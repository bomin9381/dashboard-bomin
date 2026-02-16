/**
 * 문서 임베딩 스크립트
 * 
 * PostgreSQL의 documents 테이블에서 문서를 읽어
 * OpenAI로 임베딩 생성 후 Pinecone에 업로드
 */

import { pool } from '../db/pool.js';
import { getOpenAIClient } from '../config/openai.js';
import { getPineconeIndex, createIndexIfNotExists, checkIndexExists, waitForIndexReady } from '../config/pinecone.js';
import { config } from '../config/env.js';

interface Document {
  id: number;
  store_id: number;
  title: string;
  content: string;
  vector_ids: string[];
}

/**
 * 문서 임베딩 및 Pinecone 업로드
 * 
 * 1 document = 1 vector (청킹 없음)
 */
async function embedDocument(
  document: Document,
  index: any,
  openai: any
): Promise<string[]> {
  // Title + Content 함께 임베딩
  const textToEmbed = `${document.title}\n\n${document.content}`;
  
  console.log(`  📄 문서 ID ${document.id}: 임베딩 중...`);
  
  // 임베딩 생성
  const embeddingResponse = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: textToEmbed,
  });
  
  const embedding = embeddingResponse.data[0].embedding;
  
  // 임베딩 유효성 검사
  if (!embedding || embedding.length !== 1536) {
    throw new Error(`임베딩 차원 오류: ${embedding?.length || 0} (예상: 1536)`);
  }
  
  // Pinecone에 업로드 (1 document = 1 vector)
  const vectorId = `doc-${document.id}-chunk-0`;
  
  // ✅ 벡터 레코드 구성
  // ⚠️ store_id와 document_id는 문자열로 저장 (Pinecone metadata 필터 호환성)
  const record = {
    id: vectorId,
    values: embedding,
    metadata: {
      store_id: String(document.store_id),
      document_id: String(document.id),
      title: document.title || '',
      content: document.content || '',
      full_text: textToEmbed,
    },
  };
  
  // 🔍 상세 디버깅
  console.log(`  [DEBUG] 전달할 데이터:`, {
    recordId: record.id,
    valuesType: typeof record.values,
    valuesIsArray: Array.isArray(record.values),
    valuesLength: record.values?.length,
    firstValue: record.values?.[0],
    metadataType: typeof record.metadata,
    metadataKeys: Object.keys(record.metadata),
  });
  
  const recordsArray = [record];
  console.log(`  [DEBUG] 배열 확인:`, {
    isArray: Array.isArray(recordsArray),
    length: recordsArray.length,
    firstItem: recordsArray[0] ? 'exists' : 'missing',
  });
  
  try {
    // ✅ Pinecone SDK v3: 배열을 직접 전달
    await index.upsert(recordsArray);
    
    console.log(`  ✅ 문서 ID ${document.id}: Pinecone 업로드 성공`);
  } catch (error: any) {
    console.error(`  ❌ Pinecone 업로드 실패:`, error.message);
    throw error;
  }
  
  // API rate limit 방지
  await new Promise(resolve => setTimeout(resolve, 100));
  
  return [vectorId];
}

/**
 * documents 테이블의 vector_ids 업데이트
 */
async function updateVectorIds(documentId: number, vectorIds: string[]): Promise<void> {
  await pool.query(
    `UPDATE documents 
     SET vector_ids = $1 
     WHERE id = $2`,
    [JSON.stringify(vectorIds), documentId]
  );
}

/**
 * 메인 함수
 */
async function main() {
  console.log('='.repeat(60));
  console.log('📚 문서 임베딩 스크립트 시작');
  console.log('='.repeat(60));
  
  try {
    // 1. Pinecone Index 확인 및 생성
    console.log('\n[1/4] Pinecone Index 확인 중...');
    const indexExists = await checkIndexExists();
    
    if (!indexExists) {
      console.log('Index가 없습니다. 생성 중...');
      await createIndexIfNotExists(1536); // text-embedding-3-small은 1536차원
      console.log('⏳ Index 준비 대기 중... (최대 5분 소요)');
      
      // Index가 준비될 때까지 대기
      const ready = await waitForIndexReady(5);
      
      if (!ready) {
        console.log('⚠️  Index 준비가 완료되지 않았습니다. 나중에 다시 시도하세요.');
        return;
      }
    } else {
      console.log(`✅ Index '${config.pinecone.indexName}' 확인 완료`);
      
      // Index가 준비되었는지 확인 (최대 1분 대기)
      await waitForIndexReady(1);
    }
    
    const index = await getPineconeIndex();
    const openai = getOpenAIClient();
    
    // 2. PostgreSQL에서 documents 조회
    console.log('\n[2/4] PostgreSQL에서 문서 조회 중...');
    const result = await pool.query<Document>(
      `SELECT id, store_id, title, content, vector_ids 
       FROM documents 
       ORDER BY id`
    );
    
    const documents = result.rows;
    console.log(`✔ documents ${documents.length}개 로드`);
    
    if (documents.length === 0) {
      console.log('⚠️  임베딩할 문서가 없습니다.');
      return;
    }
    
    console.log(`   → 전략: 1 document = 1 vector (청킹 없음)`);
    
    // 3. 각 문서 임베딩 및 업로드
    console.log('\n[3/4] 문서 임베딩 및 Pinecone 업로드 중...');
    let successCount = 0;
    let errorCount = 0;
    let totalChunks = 0;
    
    for (const doc of documents) {
      try {
        // 이미 vector_ids가 있으면 스킵 (재실행 방지)
        const existingIds = Array.isArray(doc.vector_ids) 
          ? doc.vector_ids 
          : (doc.vector_ids ? JSON.parse(doc.vector_ids as any) : []);
        
        if (existingIds.length > 0) {
          console.log(`  ⏭️  문서 ID ${doc.id}: 이미 임베딩됨`);
          continue;
        }
        
        const vectorIds = await embedDocument(doc, index, openai);
        totalChunks += vectorIds.length;
        
        // 4. vector_ids 업데이트
        await updateVectorIds(doc.id, vectorIds);
        
        console.log(`  ✅ 문서 ID ${doc.id}: 임베딩 완료`);
        successCount++;
        
      } catch (error: any) {
        console.error(`  ❌ 문서 ID ${doc.id} 오류:`, error.message);
        errorCount++;
      }
    }
    
    // 5. 결과 요약
    console.log('\n[4/4] 완료!');
    console.log('='.repeat(60));
    console.log(`✔ 총 ${totalChunks}개 벡터 생성 (문서당 1개)`);
    console.log(`✔ Pinecone 업로드 완료`);
    console.log(`✔ vector_ids 업데이트 완료`);
    console.log(`✅ 성공: ${successCount}개 문서`);
    if (errorCount > 0) {
      console.log(`❌ 실패: ${errorCount}개 문서`);
    }
    console.log('='.repeat(60));
    
  } catch (error: any) {
    console.error('\n❌ 오류 발생:', error);
    process.exit(1);
  } finally {
    await pool.end();
    process.exit(0);
  }
}

// 스크립트 실행
main();
