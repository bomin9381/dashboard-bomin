/**
 * 상담원 이관 API 라우트
 */

import { Router } from 'express';
import {
  createHandoffTicket,
  getTicketById,
  getPendingTickets,
  updateTicketStatus,
} from '../services/handoff.service.js';

const router = Router();

/**
 * POST /api/handoff
 * 이관 요청 생성
 */
router.post('/', async (req, res, next) => {
  try {
    const { conversationId, storeId = 1, inquiry, contactInfo } = req.body;
    
    if (!inquiry) {
      return res.status(400).json({
        success: false,
        error: { message: 'inquiry는 필수입니다.' },
      });
    }
    
    const ticket = await createHandoffTicket({
      conversationId: conversationId || null,
      storeId,
      inquiry,
      contactInfo,
    });
    
    res.json({
      success: true,
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/handoff/pending
 * 대기 중인 이관 티켓 목록 조회
 * ⚠️ /pending을 /:id보다 먼저 정의해야 함 (라우트 순서 중요)
 */
router.get('/pending', async (req, res, next) => {
  try {
    const storeId = req.query.storeId ? parseInt(req.query.storeId as string, 10) : undefined;
    
    const tickets = await getPendingTickets(storeId);
    
    res.json({
      success: true,
      data: tickets,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/handoff/:id
 * 개별 이관 티켓 조회
 */
router.get('/:id', async (req, res, next) => {
  try {
    const ticketId = parseInt(req.params.id, 10);
    
    if (isNaN(ticketId)) {
      return res.status(400).json({
        success: false,
        error: { message: '유효하지 않은 티켓 ID입니다.' },
      });
    }
    
    const ticket = await getTicketById(ticketId);
    
    if (!ticket) {
      return res.status(404).json({
        success: false,
        error: { message: '티켓을 찾을 수 없습니다.' },
      });
    }
    
    console.log('[Ticket API] 응답 데이터:', {
      id: ticket.id,
      conversationId: ticket.conversationId,
      contactInfo: ticket.contactInfo,
      inquiry: ticket.inquiry?.substring(0, 50),
      createdAt: ticket.createdAt,
    });
    
    res.json({
      success: true,
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/handoff/:id
 * 이관 티켓 상태 업데이트
 */
router.patch('/:id', async (req, res, next) => {
  try {
    const ticketId = parseInt(req.params.id, 10);
    const { status, assignedTo } = req.body;
    
    if (!status || !['pending', 'in_progress', 'resolved'].includes(status)) {
      return res.status(400).json({
        success: false,
        error: { message: 'status는 pending, in_progress, resolved 중 하나여야 합니다.' },
      });
    }
    
    const ticket = await updateTicketStatus(
      ticketId,
      status as 'pending' | 'in_progress' | 'resolved',
      assignedTo
    );
    
    res.json({
      success: true,
      data: ticket,
    });
  } catch (error: any) {
    if (error.message === '티켓을 찾을 수 없습니다.') {
      return res.status(404).json({
        success: false,
        error: { message: error.message },
      });
    }
    next(error);
  }
});

export default router;
