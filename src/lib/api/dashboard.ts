/**
 * 대시보드 API 클라이언트
 */

import { get } from '../api';
import type { ApiResponse, DashboardStats, ChannelStats, InquiryTypeStats, PendingTicket } from '@/types/admin';

/**
 * 전체 통계 조회
 */
export async function getDashboardStats(): Promise<DashboardStats> {
  const response = await get<ApiResponse<DashboardStats>>('/api/dashboard/stats');
  return response.data;
}

/**
 * 채널별 통계 조회
 */
export async function getChannelStats(): Promise<ChannelStats[]> {
  const response = await get<ApiResponse<ChannelStats[]>>('/api/dashboard/channels');
  return response.data;
}

/**
 * 문의 유형별 통계 조회
 */
export async function getInquiryTypeStats(): Promise<InquiryTypeStats[]> {
  const response = await get<ApiResponse<InquiryTypeStats[]>>('/api/dashboard/inquiry-types');
  return response.data;
}

/**
 * 이관 대기 티켓 조회
 */
export async function getPendingTickets(): Promise<PendingTicket[]> {
  const response = await get<ApiResponse<PendingTicket[]>>('/api/dashboard/pending-tickets');
  return response.data;
}
