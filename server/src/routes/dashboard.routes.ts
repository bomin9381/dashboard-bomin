/**
 * 대시보드 API 라우트
 */

import { Router } from 'express';
import {
  getDashboardStats,
  getChannelStats,
  getInquiryTypeStats,
  getPendingTickets,
} from '../services/dashboard.service.js';

const router = Router();

/**
 * GET /api/dashboard/stats
 * 전체 통계
 */
router.get('/stats', async (req, res, next) => {
  try {
    const stats = await getDashboardStats();
    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/dashboard/channels
 * 채널별 통계
 */
router.get('/channels', async (req, res, next) => {
  try {
    const stats = await getChannelStats();
    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/dashboard/inquiry-types
 * 문의 유형별 통계
 */
router.get('/inquiry-types', async (req, res, next) => {
  try {
    const stats = await getInquiryTypeStats();
    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/dashboard/pending-tickets
 * 이관 대기 티켓
 */
router.get('/pending-tickets', async (req, res, next) => {
  try {
    const tickets = await getPendingTickets();
    res.json({
      success: true,
      data: tickets,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
