/**
 * 대화 세션 API 라우트
 */

import { Router } from 'express';
import {
  createConversation,
  getConversation,
  closeConversation,
} from '../services/conversation.service.js';
import {
  createMessage,
  getMessagesByConversation,
} from '../services/message.service.js';

const router = Router();

/**
 * POST /api/conversations
 * 새 대화 세션 생성
 */
router.post('/', async (req, res, next) => {
  try {
    const { storeId = 1, channelId, userId } = req.body;
    
    // channelId가 없으면 기본 채널 조회
    let finalChannelId = channelId;
    if (!finalChannelId) {
      const { pool } = await import('../db/pool.js');
      const channelResult = await pool.query(
        'SELECT id FROM channels WHERE store_id = $1 LIMIT 1',
        [storeId]
      );
      if (channelResult.rows.length === 0) {
        return res.status(400).json({
          success: false,
          error: { message: '채널을 찾을 수 없습니다.' },
        });
      }
      finalChannelId = channelResult.rows[0].id;
    }
    
    const conversation = await createConversation({
      storeId,
      channelId: finalChannelId,
      userId,
    });
    
    res.json({
      success: true,
      data: conversation,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/conversations/:id
 * 대화 세션 조회
 */
router.get('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    const conversation = await getConversation(id);
    
    if (!conversation) {
      return res.status(404).json({
        success: false,
        error: { message: '대화 세션을 찾을 수 없습니다.' },
      });
    }
    
    res.json({
      success: true,
      data: conversation,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/conversations/:id/close
 * 대화 세션 종료
 */
router.post('/:id/close', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    await closeConversation(id);
    
    res.json({
      success: true,
      message: '대화 세션이 종료되었습니다.',
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/conversations/:id/messages
 * 메시지 저장
 */
router.post('/:id/messages', async (req, res, next) => {
  try {
    const conversationId = parseInt(req.params.id, 10);
    const { role, content, messageType, attachmentUrl } = req.body;
    
    if (!role || !content) {
      return res.status(400).json({
        success: false,
        error: { message: 'role과 content는 필수입니다.' },
      });
    }
    
    // 대화 세션 존재 확인
    const conversation = await getConversation(conversationId);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        error: { message: '대화 세션을 찾을 수 없습니다.' },
      });
    }
    
    const message = await createMessage({
      conversationId,
      role,
      content,
      messageType,
      attachmentUrl,
    });
    
    res.json({
      success: true,
      data: message,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/conversations/:id/messages
 * 메시지 목록 조회
 */
router.get('/:id/messages', async (req, res, next) => {
  try {
    const conversationId = parseInt(req.params.id, 10);
    
    // 대화 세션 존재 확인
    const conversation = await getConversation(conversationId);
    if (!conversation) {
      return res.status(404).json({
        success: false,
        error: { message: '대화 세션을 찾을 수 없습니다.' },
      });
    }
    
    const messages = await getMessagesByConversation(conversationId);
    
    res.json({
      success: true,
      data: messages,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
