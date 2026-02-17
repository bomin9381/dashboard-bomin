/**
 * Handoff API 클라이언트
 */

import { post, get, patch } from '../api';
import type { ApiResponse } from '@/types/admin';

export interface HandoffTicket {
  id: number;
  conversationId: number | null;
  storeId: number;
  status: 'pending' | 'in_progress' | 'resolved';
  inquiry: string;
  contactInfo?: string;
  assignedTo?: number;
  createdAt: string;
}

export interface CreateHandoffTicketInput {
  conversationId?: number | null;
  storeId?: number;
  inquiry: string;
  contactInfo?: string;
}

export interface UpdateHandoffTicketInput {
  status: 'pending' | 'in_progress' | 'resolved';
  assignedTo?: number;
}

/**
 * 이관 요청 생성
 */
export async function createHandoffTicket(
  input: CreateHandoffTicketInput
): Promise<HandoffTicket> {
  const response = await post<ApiResponse<HandoffTicket>>(
    '/api/handoff',
    input
  );
  return response.data;
}

/**
 * 개별 이관 티켓 조회
 */
export async function getHandoffTicket(ticketId: number): Promise<HandoffTicket> {
  const response = await get<ApiResponse<HandoffTicket>>(
    `/api/handoff/${ticketId}`
  );
  return response.data;
}

/**
 * 대기 중인 이관 티켓 목록 조회
 */
export async function getPendingHandoffTickets(
  storeId?: number
): Promise<HandoffTicket[]> {
  const params = storeId ? `?storeId=${storeId}` : '';
  const response = await get<ApiResponse<HandoffTicket[]>>(
    `/api/handoff/pending${params}`
  );
  return response.data;
}

/**
 * 이관 티켓 상태 업데이트
 */
export async function updateHandoffTicket(
  ticketId: number,
  input: UpdateHandoffTicketInput
): Promise<HandoffTicket> {
  const response = await patch<ApiResponse<HandoffTicket>>(
    `/api/handoff/${ticketId}`,
    input
  );
  return response.data;
}
