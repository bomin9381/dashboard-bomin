/**
 * RAG (Retrieval-Augmented Generation) 서비스
 * 
 * Pinecone + OpenAI를 사용한 FAQ 답변 생성
 */

import { getPineconeIndex } from '../config/pinecone.js';
import { getOpenAIClient } from '../config/openai.js';
import { pool } from '../db/pool.js';
import { ChatResponse } from './chat.service.js';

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
  try {
    // 1. 사용자 질문 임베딩 생성
    const openai = getOpenAIClient();
    const embeddingResponse = await openai.embeddings.create({
      model: 'text-embedding-3-small',
      input: userMessage,
    });
    
    const queryEmbedding = embeddingResponse.data[0].embedding;
    
    // 2. Pinecone에서 유사 문서 검색
    const index = await getPineconeIndex();
    const queryResponse = await index.query({
      vector: queryEmbedding,
      topK: 3,
      filter: {
        store_id: { $eq: storeId },
      },
      includeMetadata: true,
    });
    
    // 3. 검색된 문서로 컨텍스트 구성
    const contexts = queryResponse.matches.map((match: any) => {
      return match.metadata?.content || match.metadata?.text || '';
    }).filter(Boolean);
    
    if (contexts.length === 0) {
      return {
        message: '죄송합니다. 관련 정보를 찾을 수 없습니다. 상담원에게 문의해주세요.',
        type: 'text',
      };
    }
    
    // 4. GPT로 답변 생성
    const systemPrompt = `당신은 친절한 CS 챗봇입니다. 다음 FAQ 정보를 바탕으로 사용자의 질문에 답변해주세요.
답변은 친절하고 명확하게 작성해주세요.`;

    const userPrompt = `사용자 질문: ${userMessage}

참고 정보:
${contexts.map((ctx, i) => `${i + 1}. ${ctx}`).join('\n')}`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.7,
      max_tokens: 500,
    });
    
    const answer = completion.choices[0].message.content || '답변을 생성할 수 없습니다.';
    
    // 5. 메시지 및 로그 저장 (트랜잭션)
    if (conversationId) {
      await saveRAGLog(conversationId, userMessage, queryResponse.matches, answer);
    }
    
    return {
      message: answer,
      type: 'text',
      metadata: {
        retrievedChunks: queryResponse.matches.length,
      },
    };
    
  } catch (error: any) {
    console.error('RAG 처리 오류:', error);
    return {
      message: '일시적인 오류가 발생했습니다. 잠시 후 다시 시도해주세요.',
      type: 'text',
    };
  }
}

/**
 * RAG 검색 로그 저장
 */
async function saveRAGLog(
  conversationId: number,
  query: string,
  retrievedChunks: any[],
  answer: string
) {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // retrieval_logs 저장
    await client.query(
      `INSERT INTO retrieval_logs (conversation_id, query, retrieved_chunks, answer)
       VALUES ($1, $2, $3, $4)`,
      [
        conversationId,
        query,
        JSON.stringify(retrievedChunks),
        answer,
      ]
    );
    
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
