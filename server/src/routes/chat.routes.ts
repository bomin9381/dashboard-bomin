/**
 * 채팅 API 라우트
 * 
 * POST /api/chat/query - 사용자 질문 처리 (RAG 포함)
 */

import { Router } from 'express';
import { handleChatQuery } from '../services/chat.service.js';
import { createMessage } from '../services/message.service.js';

const router = Router();

/**
 * POST /api/chat/query
 * 사용자 질문 처리 (의도 분기 → RAG/배송조회/상담원 연결)
 */
router.post('/query', async (req, res, next) => {
  try {
    const { message, userId, conversationId, storeId = 1 } = req.body;
    
    if (!message) {
      return res.status(400).json({
        success: false,
        error: { message: 'message는 필수입니다.' },
      });
    }
    
    // 1. 채팅 처리 (의도 분기 → RAG/배송조회/상담원 연결)
    // ⚠️ RAG의 경우 messages + retrieval_logs가 트랜잭션으로 저장됨
    // 다른 의도(배송조회, 상담원 연결)의 경우만 별도로 messages 저장
    const response = await handleChatQuery(
      message,
      userId,
      conversationId,
      storeId
    );
    
    // 2. RAG가 아닌 경우에만 messages 저장 (RAG는 이미 저장됨)
    if (conversationId && !response.metadata?.sources) {
      // 사용자 메시지 저장
      await createMessage({
        conversationId,
        role: 'user',
        content: message,
        messageType: 'text',
      });
      
      // 봇 응답 메시지 저장
      await createMessage({
        conversationId,
        role: 'assistant',
        content: response.message,
        messageType: response.type,
      });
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
