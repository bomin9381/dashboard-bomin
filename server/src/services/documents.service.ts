/**
 * 문서 관리 서비스
 * - 문서 CRUD 및 Pinecone 임베딩 관리
 */

import { pool } from '../db/pool.js';
import { getOpenAIClient } from '../config/openai.js';
import { getPineconeIndex } from '../config/pinecone.js';

export interface Document {
  id: number;
  store_id: number;
  title: string;
  content: string;
  vector_ids: string[];
  created_at: Date;
}

export interface CreateDocumentInput {
  storeId: number;
  title: string;
  content: string;
}

export interface UpdateDocumentInput {
  title?: string;
  content?: string;
}

/**
 * 문서 목록 조회
 */
export async function getDocuments(storeId?: number): Promise<Document[]> {
  let query = `SELECT id, store_id, title, content, vector_ids, created_at FROM documents`;
  const params: any[] = [];
  
  if (storeId) {
    query += ` WHERE store_id = $1`;
    params.push(storeId);
  }
  
  query += ` ORDER BY created_at DESC`;
  
  const result = await pool.query(query, params);
  return result.rows.map(row => ({
    ...row,
    vector_ids: row.vector_ids || [],
  }));
}

/**
 * 문서 상세 조회
 */
export async function getDocumentById(id: number): Promise<Document | null> {
  const result = await pool.query(
    `SELECT id, store_id, title, content, vector_ids, created_at 
     FROM documents 
     WHERE id = $1`,
    [id]
  );
  
  if (result.rows.length === 0) {
    return null;
  }
  
  return {
    ...result.rows[0],
    vector_ids: result.rows[0].vector_ids || [],
  };
}

/**
 * 문서 임베딩 및 Pinecone 업로드
 */
async function embedAndUploadToPinecone(
  documentId: number,
  storeId: number,
  title: string,
  content: string
): Promise<string[]> {
  const openai = await getOpenAIClient();
  const index = await getPineconeIndex();
  
  // Title + Content 함께 임베딩
  const textToEmbed = `${title}\n\n${content}`;
  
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
  const vectorId = `doc-${documentId}-chunk-0`;
  
  const record = {
    id: vectorId,
    values: embedding,
    metadata: {
      store_id: String(storeId),
      document_id: String(documentId),
      title: title || '',
      content: content || '',
      full_text: textToEmbed,
    },
  };
  
  await index.upsert([record]);
  
  // API rate limit 방지
  await new Promise(resolve => setTimeout(resolve, 100));
  
  return [vectorId];
}

/**
 * Pinecone에서 문서 벡터 삭제
 */
async function deleteFromPinecone(vectorIds: string[]): Promise<void> {
  if (vectorIds.length === 0) {
    return;
  }
  
  const index = await getPineconeIndex();
  await index.deleteMany(vectorIds);
}

/**
 * 문서 생성 (DB 저장 + Pinecone 임베딩)
 */
export async function createDocument(
  input: CreateDocumentInput
): Promise<Document> {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // 1. DB에 문서 저장
    const insertResult = await client.query(
      `INSERT INTO documents (store_id, title, content, vector_ids)
       VALUES ($1, $2, $3, '[]'::jsonb)
       RETURNING id, store_id, title, content, vector_ids, created_at`,
      [input.storeId, input.title, input.content]
    );
    
    const document = insertResult.rows[0];
    const documentId = document.id;
    
    // 2. Pinecone에 임베딩 업로드
    const vectorIds = await embedAndUploadToPinecone(
      documentId,
      input.storeId,
      input.title,
      input.content
    );
    
    // 3. vector_ids 업데이트
    await client.query(
      `UPDATE documents 
       SET vector_ids = $1::jsonb
       WHERE id = $2`,
      [JSON.stringify(vectorIds), documentId]
    );
    
    await client.query('COMMIT');
    
    return {
      ...document,
      vector_ids: vectorIds,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * 문서 수정 (DB 업데이트 + Pinecone 재임베딩)
 */
export async function updateDocument(
  id: number,
  input: UpdateDocumentInput
): Promise<Document> {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // 1. 기존 문서 조회
    const existingResult = await client.query(
      `SELECT id, store_id, title, content, vector_ids 
       FROM documents 
       WHERE id = $1`,
      [id]
    );
    
    if (existingResult.rows.length === 0) {
      throw new Error('문서를 찾을 수 없습니다.');
    }
    
    const existing = existingResult.rows[0];
    const oldVectorIds = existing.vector_ids || [];
    
    // 2. 업데이트할 필드 결정
    const newTitle = input.title !== undefined ? input.title : existing.title;
    const newContent = input.content !== undefined ? input.content : existing.content;
    
    // 3. DB 업데이트
    const updateResult = await client.query(
      `UPDATE documents 
       SET title = $1, content = $2
       WHERE id = $3
       RETURNING id, store_id, title, content, vector_ids, created_at`,
      [newTitle, newContent, id]
    );
    
    // 4. 기존 벡터 삭제
    if (oldVectorIds.length > 0) {
      await deleteFromPinecone(oldVectorIds);
    }
    
    // 5. 새로 임베딩 및 업로드
    const newVectorIds = await embedAndUploadToPinecone(
      id,
      existing.store_id,
      newTitle,
      newContent
    );
    
    // 6. vector_ids 업데이트
    await client.query(
      `UPDATE documents 
       SET vector_ids = $1::jsonb
       WHERE id = $2`,
      [JSON.stringify(newVectorIds), id]
    );
    
    await client.query('COMMIT');
    
    return {
      ...updateResult.rows[0],
      vector_ids: newVectorIds,
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * 문서 삭제 (DB 삭제 + Pinecone 벡터 삭제)
 */
export async function deleteDocument(id: number): Promise<void> {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // 1. 기존 문서 조회 (vector_ids 확인)
    const existingResult = await client.query(
      `SELECT vector_ids FROM documents WHERE id = $1`,
      [id]
    );
    
    if (existingResult.rows.length === 0) {
      throw new Error('문서를 찾을 수 없습니다.');
    }
    
    const vectorIds = existingResult.rows[0].vector_ids || [];
    
    // 2. Pinecone에서 벡터 삭제
    if (vectorIds.length > 0) {
      await deleteFromPinecone(vectorIds);
    }
    
    // 3. DB에서 문서 삭제
    await client.query(`DELETE FROM documents WHERE id = $1`, [id]);
    
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
