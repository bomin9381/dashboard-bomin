/**
 * RAG (Retrieval-Augmented Generation) 서비스
 * 
 * Pinecone + OpenAI를 사용한 FAQ 답변 생성
 */

import { getPineconeIndex } from '../config/pinecone.js';
import { getOpenAIClient } from '../config/openai.js';
import { pool } from '../db/pool.js';
import { ChatResponse } from './chat.service.js';

// 상수 설정
const MIN_SCORE = 0.45; // 최소 유사도 점수 (0.5에서 0.45로 낮춤 - FAQ 범위 확대)
const TOP_K = 3; // 기본 검색 개수
const MAX_RETRIES = 3; // API 재시도 횟수
const RETRY_DELAY = 1000; // 재시도 대기 시간 (ms)

/**
 * API 호출 재시도 헬퍼 함수
 */
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  retries: number = MAX_RETRIES,
  delay: number = RETRY_DELAY
): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
    if (retries <= 0) {
      throw error;
    }
    
    // 재시도 가능한 에러인지 확인
    const isRetryable = 
      error.status === 429 || // Rate limit
      error.status === 500 || // Server error
      error.status === 503 || // Service unavailable
      error.code === 'ECONNRESET' || // Connection reset
      error.code === 'ETIMEDOUT'; // Timeout
    
    if (!isRetryable) {
      throw error;
    }
    
    console.warn(`API 호출 실패, ${delay}ms 후 재시도... (남은 횟수: ${retries - 1})`);
    await new Promise(resolve => setTimeout(resolve, delay));
    return retryWithBackoff(fn, retries - 1, delay * 2); // Exponential backoff
  }
}

/**
 * RAG 처리 메인 함수
 * 
 * @param userMessage 사용자 질문
 * @param conversationId 대화 세션 ID
 * @param storeId 업체 ID
 */
export async function handleRAG(
  userMessage: string,
  conversationId?: number,
  storeId: number = 1
): Promise<ChatResponse> {
  const startTime = Date.now();
  
  try {
    console.log(`[RAG] 질문 처리 시작: "${userMessage.substring(0, 50)}..."`);
    
    // 1. 사용자 질문 임베딩 생성 (재시도 포함)
    const openai = getOpenAIClient();
    const embeddingResponse = await retryWithBackoff(async () => {
      return await openai.embeddings.create({
        model: 'text-embedding-3-small',
        input: userMessage,
      });
    });
    
    const queryEmbedding = embeddingResponse.data[0].embedding;
    console.log(`[RAG] 임베딩 생성 완료 (차원: ${queryEmbedding.length})`);
    
    // 2. Pinecone에서 유사 문서 검색 (재시도 포함)
    // ⚠️ store_id는 문자열로 저장되므로 문자열로 변환
    const index = await getPineconeIndex();
    const queryResponse = await retryWithBackoff(async () => {
      return await index.query({
        vector: queryEmbedding,
        topK: TOP_K,
        filter: {
          store_id: { $eq: String(storeId) }, // 문자열로 변환
        },
        includeMetadata: true,
      });
    });
    
    console.log(`[RAG] 검색 완료 (총 ${queryResponse.matches.length}개 결과)`);
    
    // 3. Score threshold 적용
    const relevantMatches = queryResponse.matches.filter(
      (match: any) => (match.score || 0) >= MIN_SCORE
    );
    
    // 품질 모니터링: 낮은 점수 경고
    if (relevantMatches.length > 0) {
      const maxScore = Math.max(...relevantMatches.map((m: any) => m.score || 0));
      if (maxScore < 0.6) {
        console.warn(`[RAG] ⚠️ 낮은 유사도 점수 감지 (최고 점수: ${maxScore.toFixed(3)})`);
      }
    }
    
    if (relevantMatches.length === 0) {
      console.log(`[RAG] 관련 문서 없음 (모든 결과가 ${MIN_SCORE} 미만)`);
      // 관련 문서가 없으면 handoff로 전환
      // ⚠️ 단, FAQ 범위 질문(회원가입, 배송, 반품 등)은 상담원 연결보다는
      // FAQ 문서를 추가하는 것이 우선이지만, 현재는 handoff로 전환
      return {
        message: '죄송합니다. 관련 정보를 찾을 수 없습니다. 상담원에게 문의해주세요.',
        type: 'text',
        metadata: {
          shouldHandoff: true, // handoff로 전환 플래그
        },
      };
    }
    
    console.log(`[RAG] ${relevantMatches.length}개 관련 문서 발견 (점수: ${relevantMatches.map((m: any) => m.score?.toFixed(3)).join(', ')})`);
    
    // 4. 검색된 문서로 컨텍스트 구성
    const contexts = relevantMatches.map((match: any) => {
      return match.metadata?.full_text || match.metadata?.content || match.metadata?.text || '';
    }).filter(Boolean);
    
    // 5. GPT로 답변 생성 (재시도 포함)
    const systemPrompt = `당신은 친절한 CS 챗봇입니다. 다음 FAQ 정보를 바탕으로 사용자의 질문에 답변해주세요.
답변은 친절하고 명확하게 작성해주세요.`;

    const userPrompt = `사용자 질문: ${userMessage}

참고 정보:
${contexts.map((ctx, i) => `${i + 1}. ${ctx}`).join('\n')}`;

    const completion = await retryWithBackoff(async () => {
      return await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: 500,
      });
    });
    
    const answer = completion.choices[0].message.content || '답변을 생성할 수 없습니다.';
    
    // 6. sources 정보 구성
    const sources = relevantMatches.map((match: any) => ({
      documentId: match.metadata?.document_id || null,
      score: match.score || 0,
      title: match.metadata?.title || null,
    }));
    
    // 7. 메시지 및 로그 저장 (트랜잭션)
    if (conversationId) {
      try {
        await saveRAGMessagesAndLog(conversationId, userMessage, answer, relevantMatches);
      } catch (dbError: any) {
        console.error('[RAG] DB 저장 오류:', dbError.message);
        // DB 저장 실패해도 응답은 반환
      }
    }
    
    const duration = Date.now() - startTime;
    console.log(`[RAG] 처리 완료 (소요 시간: ${duration}ms)`);
    
    return {
      message: answer,
      type: 'text',
      metadata: {
        retrievedChunks: relevantMatches.length,
        sources,
      },
    };
    
  } catch (error: any) {
    const duration = Date.now() - startTime;
    console.error(`[RAG] 처리 오류 (소요 시간: ${duration}ms):`, {
      message: error.message,
      stack: error.stack,
      status: error.status,
      code: error.code,
    });
    
    // 구체적인 에러 메시지
    let errorMessage = '일시적인 오류가 발생했습니다. 잠시 후 다시 시도해주세요.';
    
    if (error.status === 429) {
      errorMessage = '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.';
    } else if (error.status === 401 || error.status === 403) {
      errorMessage = '인증 오류가 발생했습니다. 관리자에게 문의해주세요.';
    } else if (error.message?.includes('Pinecone')) {
      errorMessage = '검색 서비스에 일시적인 문제가 있습니다. 잠시 후 다시 시도해주세요.';
    }
    
    return {
      message: errorMessage,
      type: 'text',
    };
  }
}

/**
 * RAG 메시지 및 로그 저장 (트랜잭션) ⭐
 * 
 * messages + retrieval_logs를 하나의 트랜잭션으로 저장
 */
/**
 * RAG 메시지 및 로그 저장 (트랜잭션)
 * 
 * messages + retrieval_logs를 하나의 트랜잭션으로 저장
 */
async function saveRAGMessagesAndLog(
  conversationId: number,
  userMessage: string,
  answer: string,
  retrievedChunks: any[]
) {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // 1. 사용자 메시지 저장
    await client.query(
      `INSERT INTO messages (conversation_id, role, content, message_type)
       VALUES ($1, $2, $3, $4)`,
      [conversationId, 'user', userMessage, 'text']
    );
    
    // 2. 봇 응답 메시지 저장
    await client.query(
      `INSERT INTO messages (conversation_id, role, content, message_type)
       VALUES ($1, $2, $3, $4)`,
      [conversationId, 'assistant', answer, 'text']
    );
    
    // 3. retrieval_logs 저장
    // ⚠️ retrievedChunks는 match 객체 배열이므로 필요한 정보만 추출
    const chunksData = retrievedChunks.map((match: any) => {
      // match 객체가 제대로 전달되었는지 확인
      if (!match || typeof match !== 'object') {
        console.warn('[RAG] 잘못된 match 객체:', match);
        return null;
      }
      
      return {
        document_id: String(match.metadata?.document_id || ''),
        score: typeof match.score === 'number' ? match.score : 0,
        title: String(match.metadata?.title || ''),
        content: String(match.metadata?.content || match.metadata?.full_text || '').substring(0, 200), // 처음 200자만
      };
    }).filter(Boolean); // null 제거
    
    const chunksJson = JSON.stringify(chunksData);
    
    // 디버깅: 저장 전 확인
    try {
      JSON.parse(chunksJson); // 저장 전 유효성 검사
    } catch (e) {
      console.error('[RAG] chunksData 직렬화 실패:', e);
      console.error('[RAG] chunksData:', chunksData);
      throw new Error('retrieved_chunks 직렬화 실패');
    }
    
    await client.query(
      `INSERT INTO retrieval_logs (conversation_id, query, retrieved_chunks, answer)
       VALUES ($1, $2, $3, $4)`,
      [
        conversationId,
        userMessage,
        chunksJson, // 이미 JSON 문자열
        answer,
      ]
    );
    
    await client.query('COMMIT');
    console.log(`[RAG] DB 저장 완료 (conversation_id: ${conversationId})`);
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('[RAG] DB 저장 실패:', error.message);
    throw error;
  } finally {
    client.release();
  }
}
