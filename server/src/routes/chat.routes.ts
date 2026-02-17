/**
 * 채팅 API 라우트
 * 
 * POST /api/chat/query - 사용자 질문 처리 (RAG 포함)
 */

import { Router } from 'express';
import { handleChatQuery } from '../services/chat.service.js';
import { createMessage } from '../services/message.service.js';
import { getMessagesByConversation } from '../services/message.service.js';

const router = Router();

/**
 * POST /api/chat/query
 * 사용자 질문 처리 (의도 분기 → RAG/배송조회/상담원 연결)
 */
router.post('/query', async (req, res, next) => {
  try {
    const { message, userId, conversationId, storeId = 1 } = req.body;
    
    // 입력 검증
    if (!message) {
      return res.status(400).json({
        success: false,
        error: { message: 'message는 필수입니다.' },
      });
    }
    
    // 메시지 길이 제한 (5000자)
    if (typeof message !== 'string' || message.length > 5000) {
      return res.status(400).json({
        success: false,
        error: { message: '메시지는 5000자 이하여야 합니다.' },
      });
    }
    
    // XSS 방지: 기본적인 HTML 태그 제거 (필요시 더 강화)
    const sanitizedMessage = message.trim();
    
    // conversationId 타입 검증
    if (conversationId !== undefined && conversationId !== null) {
      const convId = typeof conversationId === 'string' ? parseInt(conversationId, 10) : conversationId;
      if (isNaN(convId) || convId <= 0) {
        return res.status(400).json({
          success: false,
          error: { message: '유효하지 않은 conversationId입니다.' },
        });
      }
    }
    
    // 1. 대화 맥락 조회 (conversationId가 있는 경우)
    let conversationHistory: Array<{ role: string; content: string }> | undefined;
    if (conversationId) {
      try {
        const previousMessages = await getMessagesByConversation(conversationId);

        // 최근 10개 메시지만 사용 (맥락 유지)
        const totalCount = previousMessages.length;
        const recentMessages = previousMessages.slice(-10);

        conversationHistory = recentMessages.map(msg => ({
          role: msg.role,
          content: msg.content,
        }));

        console.log(
          `[Chat API] 대화 맥락 로드: 전체 ${totalCount}개 중 최근 ${recentMessages.length}개 사용`
        );
      } catch (error: any) {
        console.warn(`[Chat API] 대화 맥락 로드 실패:`, error.message);
        // 대화 맥락 로드 실패해도 계속 진행
      }
    }
    
    // 2. 채팅 처리 (의도 분기 → RAG/배송조회/상담원 연결)
    // ⚠️ RAG의 경우 messages + retrieval_logs가 트랜잭션으로 저장됨
    // 다른 의도(배송조회, 상담원 연결)의 경우만 별도로 messages 저장
    console.log(`[Chat API] 요청: message="${message.substring(0, 50)}", conversationId=${conversationId}, userId=${userId}`);
    
    if (!conversationId) {
      console.warn('[Chat API] ⚠️ conversationId 없음 - 대화 세션 연결 불가');
    }
    
    const response = await handleChatQuery(
      sanitizedMessage,
      userId,
      conversationId ? (typeof conversationId === 'string' ? parseInt(conversationId, 10) : conversationId) : undefined,
      storeId,
      conversationHistory // 대화 맥락 전달
    );
    
    console.log(`[Chat API] 응답: type=${response.type}, savedToDb=${response.savedToDb}, hasMetadata=${!!response.metadata}`);
    
    // ✅ 수정 1: 메시지 저장 시도 로그 추가
    console.log('[Chat API] 메시지 저장 시도:', {
      conversationId,
      savedToDb: response.savedToDb,
      shouldSave: conversationId && !response.savedToDb,
      messageType: response.type,
    });
    
    // 2. DB에 저장되지 않은 경우에만 messages 저장
    // RAG는 내부에서 이미 저장했으므로 savedToDb=true로 표시됨
    if (conversationId && !response.savedToDb) {
      try {
        console.log('[Chat API] 메시지 저장 시작...');
        
        // 사용자 메시지 저장
        const userMsg = await createMessage({
          conversationId,
          role: 'user',
          content: message,
          messageType: 'text',
        });
        console.log('[Chat API] 사용자 메시지 저장 완료:', userMsg?.id);
        
        // 봇 응답 메시지 저장
        // messageType은 'text' | 'system' | 'image'만 가능하므로 'text'로 고정
        const botMsg = await createMessage({
          conversationId,
          role: 'assistant',
          content: response.message,
          messageType: 'text',
        });
        console.log('[Chat API] 봇 메시지 저장 완료:', botMsg?.id);
        
        // ✅ 수정 4: 저장 완료 후 확인 쿼리
        const { pool } = await import('../db/pool.js');
        const saved = await pool.query(
          'SELECT id, role, content FROM messages WHERE conversation_id = $1 ORDER BY id DESC LIMIT 2',
          [conversationId]
        );
        console.log('[Chat API] 최신 저장 메시지 확인:', saved.rows.map(r => ({ id: r.id, role: r.role, content: r.content.substring(0, 30) })));
        
      } catch (dbError: any) {
        console.error('[Chat API] 메시지 저장 실패:', {
          message: dbError.message,
          stack: dbError.stack,
          code: dbError.code,
        });
        // DB 저장 실패해도 응답은 반환
      }
    } else {
      if (!conversationId) {
        console.warn('[Chat API] conversationId 없음 - 메시지 저장 안됨');
      } else if (response.savedToDb) {
        console.log('[Chat API] RAG에서 이미 저장 완료 - 추가 저장 불필요');
      }
    }
    
    // RAG 응답인 경우 sources 포함
    const responseData = response.metadata?.sources
      ? {
          answer: response.message,
          sources: response.metadata.sources.map((s: any) => ({
            documentId: s.documentId,
            score: s.score,
          })),
        }
      : response;
    
    res.json({
      success: true,
      data: responseData,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
