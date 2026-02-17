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
 * 일반적인 인사말이나 무의미한 질문인지 확인
 */
function isGreetingOrMeaninglessQuery(message: string): boolean {
  const lowerMessage = message.toLowerCase().trim();
  
  // 일반적인 인사말 패턴
  const greetingPatterns = [
    '안녕',
    '안녕하세요',
    '안녕하세',
    '하이',
    'hi',
    'hello',
    '헬로',
    '반가워',
    '반갑',
    '좋은',
    '좋은하루',
    '좋은 하루',
    '좋은날',
    '좋은 날',
  ];
  
  // 무의미한 질문 패턴
  const meaninglessPatterns = [
    '배고파',
    '배고프',
    '배고',
    '졸려',
    '피곤',
    '심심',
    '재미',
    '놀자',
    '놀아',
    '게임',
    '놀이',
    '테스트',
    '테스트중',
    '테스트 중',
    '테스트해',
    '테스트 해',
    '테스트해봐',
    '테스트 해봐',
    'ㅎㅎ',
    'ㅋㅋ',
    'ㅠㅠ',
    'ㅜㅜ',
    '하하',
    '호호',
    '헤헤',
    'ㅇㅇ',
    'ㅇ',
    '네',
    '응',
    '그래',
    '맞아',
    '맞다',
    '맞네',
    '맞아요',
    '맞습니다',
    '맞아요',
    '맞아',
    '맞다',
    '맞네',
    '맞아요',
    '맞습니다',
  ];
  
  // 매우 짧은 메시지 (2글자 이하)
  if (message.trim().length <= 2) {
    return true;
  }
  
  // 인사말 패턴 확인
  for (const pattern of greetingPatterns) {
    if (lowerMessage.includes(pattern)) {
      // "안녕하세요, 배송조회 하고 싶어요" 같은 경우는 제외
      if (lowerMessage.length > 10) {
        // 긴 메시지는 실제 문의일 가능성 높음
        continue;
      }
      return true;
    }
  }
  
  // 무의미한 질문 패턴 확인
  for (const pattern of meaninglessPatterns) {
    if (lowerMessage === pattern || lowerMessage.startsWith(pattern + ' ') || lowerMessage.endsWith(' ' + pattern)) {
      return true;
    }
  }
  
  return false;
}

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
  storeId: number = 1,
  conversationHistory?: Array<{ role: string; content: string }> // 대화 맥락 추가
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
      
      // 일반적인 인사말이나 무의미한 질문인지 확인
      const isGreetingOrMeaningless = isGreetingOrMeaninglessQuery(userMessage);
      
      if (isGreetingOrMeaningless) {
        // 인사말이나 무의미한 질문은 친절하게 응답하고 handoff로 보내지 않음
        return {
          message: '안녕하세요! 무엇을 도와드릴까요? 배송조회, 반품/교환, 회원가입 등 궁금한 사항을 물어보세요.',
          type: 'text',
          metadata: {
            shouldHandoff: false, // handoff로 보내지 않음
          },
          savedToDb: false, // 메시지 저장 필요 (라우트에서 처리)
        };
      }
      
      // 실제 문의인데 관련 문서가 없는 경우
      // 자동 상담원 연결하지 않고 친절한 안내 메시지 반환
      return {
        message: '죄송합니다. 해당 내용은 답변하기 어렵습니다.\n\n다른 질문을 해주시거나, 상담원 연결이 필요하시면 "상담원 연결" 이라고 입력해주세요.',
        type: 'text',
        metadata: {
          shouldHandoff: false, // 자동 handoff 하지 않음
        },
        savedToDb: false, // 메시지 저장 필요 (라우트에서 처리)
      };
    }
    
    console.log(`[RAG] ${relevantMatches.length}개 관련 문서 발견 (점수: ${relevantMatches.map((m: any) => m.score?.toFixed(3)).join(', ')})`);
    
    // 4. 검색된 문서로 컨텍스트 구성
    const contexts = relevantMatches.map((match: any) => {
      return match.metadata?.full_text || match.metadata?.content || match.metadata?.text || '';
    }).filter(Boolean);
    
    // 5. GPT로 답변 생성 (재시도 포함)
    // 시스템 프롬프트 강화
    const systemPrompt = `당신은 "테스트 쇼핑몰"의 친절한 CS 챗봇입니다.

규칙:
1. 항상 한국어로 답변
2. 반말 금지, 존댓말 사용
3. 답변은 3문장 이내로 간결하게
4. 모르는 내용은 "확인이 어렵습니다"로 안내
5. 쇼핑몰과 무관한 질문은 정중히 거절

답변 가능한 범위:
- 반품/교환 정책
- 배송 관련
- 회원/포인트 혜택
- 상품 문의

답변 불가:
- 타 쇼핑몰 비교
- 개인 추천 (취향 기반)
- 쇼핑몰 외 일반 지식

다음 FAQ 정보를 바탕으로 사용자의 질문에 답변해주세요.`;

    // 대화 맥락 포함 (최근 5개 메시지)
    const historyMessages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }> = [];
    
    if (conversationHistory && conversationHistory.length > 0) {
      // 최근 5개 메시지만 포함
      const recentHistory = conversationHistory.slice(-5);
      for (const msg of recentHistory) {
        // role 변환: 'user' -> 'user', 'assistant' -> 'assistant', 나머지 -> 'system'
        const role = msg.role === 'user' ? 'user' : msg.role === 'assistant' ? 'assistant' : 'system';
        historyMessages.push({ role, content: msg.content });
      }
    }

    const userPrompt = `사용자 질문: ${userMessage}

참고 정보:
${contexts.map((ctx, i) => `${i + 1}. ${ctx}`).join('\n')}`;

    const completion = await retryWithBackoff(async () => {
      return await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          ...historyMessages, // 대화 맥락 포함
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
    let savedSuccessfully = false;
    if (conversationId) {
      try {
        console.log('[RAG] 메시지 저장 시작 (conversationId:', conversationId, ')');
        await saveRAGMessagesAndLog(conversationId, userMessage, answer, relevantMatches);
        savedSuccessfully = true;
        console.log('[RAG] 메시지 저장 완료');
      } catch (dbError: any) {
        console.error('[RAG] DB 저장 오류:', {
          message: dbError.message,
          stack: dbError.stack,
          code: dbError.code,
        });
        savedSuccessfully = false;
        // DB 저장 실패해도 응답은 반환
      }
    } else {
      console.warn('[RAG] conversationId 없음 - 메시지 저장 안됨');
    }
    
    const duration = Date.now() - startTime;
    console.log(`[RAG] 처리 완료 (소요 시간: ${duration}ms, savedToDb: ${savedSuccessfully})`);
    
    // ✅ 수정 3: savedToDb 플래그 확인 및 로그
    return {
      message: answer,
      type: 'text',
      savedToDb: savedSuccessfully, // 실제 저장 성공 여부 반환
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
      savedToDb: false, // 에러 발생 시 메시지 저장 필요 (라우트에서 처리)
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
    console.log('[RAG] 트랜잭션 시작 (saveRAGMessagesAndLog)');
    await client.query('BEGIN');
    
    // 1. 사용자 메시지 저장
    console.log('[RAG] 사용자 메시지 INSERT 시도');
    const userMsgResult = await client.query(
      `INSERT INTO messages (conversation_id, role, content, message_type)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [conversationId, 'user', userMessage, 'text']
    );
    console.log('[RAG] 사용자 메시지 저장 완료:', userMsgResult.rows[0]?.id);
    
    // 2. 봇 응답 메시지 저장
    console.log('[RAG] 봇 메시지 INSERT 시도');
    const botMsgResult = await client.query(
      `INSERT INTO messages (conversation_id, role, content, message_type)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [conversationId, 'assistant', answer, 'text']
    );
    console.log('[RAG] 봇 메시지 저장 완료:', botMsgResult.rows[0]?.id);
    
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
      console.log('[RAG] retrieval_logs 저장 준비 완료 (chunks 개수:', chunksData.length, ')');
    } catch (e) {
      console.error('[RAG] chunksData 직렬화 실패:', e);
      console.error('[RAG] chunksData:', chunksData);
      throw new Error('retrieved_chunks 직렬화 실패');
    }
    
    // 3. retrieval_logs 저장
    console.log('[RAG] retrieval_logs INSERT 시도');
    const logResult = await client.query(
      `INSERT INTO retrieval_logs (conversation_id, query, retrieved_chunks, answer)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [
        conversationId,
        userMessage,
        chunksJson, // 이미 JSON 문자열
        answer,
      ]
    );
    console.log('[RAG] retrieval_logs 저장 완료:', logResult.rows[0]?.id);
    
    await client.query('COMMIT');
    console.log(`[RAG] 트랜잭션 커밋 완료 (conversation_id: ${conversationId})`);
    
    // ✅ 수정 4: 저장 완료 후 확인 쿼리
    const saved = await client.query(
      'SELECT id, role, content FROM messages WHERE conversation_id = $1 ORDER BY id DESC LIMIT 2',
      [conversationId]
    );
    console.log('[RAG] 최신 저장 메시지 확인:', saved.rows.map(r => ({ 
      id: r.id, 
      role: r.role, 
      content: r.content.substring(0, 30) + '...' 
    })));
    
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('[RAG] DB 저장 실패 (트랜잭션 롤백):', {
      message: error.message,
      stack: error.stack,
      code: error.code,
    });
    throw error;
  } finally {
    client.release();
  }
}
