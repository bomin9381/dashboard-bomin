/**
 * 채팅 API 클라이언트
 */

import { post, get } from '../api';
import type { ApiResponse } from '@/types/admin';

export interface Conversation {
  id: number;
  storeId: number;
  channelId: number;
  userId: string | null;
  status: string;
  startedAt: string;
  endedAt: string | null;
  inquiryType: string | null;
  satisfactionScore: number | null;
  resolved: boolean | null;
}

export interface Message {
  id: number;
  conversationId: number;
  role: 'user' | 'assistant' | 'system';
  content: string;
  messageType: 'text' | 'system' | 'image';
  attachmentUrl: string | null;
  createdAt: string;
}

/**
 * 새 대화 세션 생성
 */
export async function createConversation(
  storeId: number = 1,
  channelId?: number,
  userId?: string
): Promise<Conversation> {
  const response = await post<ApiResponse<Conversation>>(
    '/api/conversations',
    { storeId, channelId, userId }
  );
  return response.data;
}

/**
 * 대화 세션 조회
 */
export async function getConversation(id: number): Promise<Conversation> {
  const response = await get<ApiResponse<Conversation>>(`/api/conversations/${id}`);
  return response.data;
}

/**
 * 메시지 저장
 */
export async function createMessage(
  conversationId: number,
  role: 'user' | 'assistant' | 'system',
  content: string,
  messageType: 'text' | 'system' | 'image' = 'text',
  attachmentUrl?: string
): Promise<Message> {
  const response = await post<ApiResponse<Message>>(
    `/api/conversations/${conversationId}/messages`,
    { role, content, messageType, attachmentUrl }
  );
  return response.data;
}

/**
 * 메시지 목록 조회
 */
export async function getMessages(conversationId: number): Promise<Message[]> {
  const response = await get<ApiResponse<Message[]>>(
    `/api/conversations/${conversationId}/messages`
  );
  return response.data;
}

/**
 * 채팅 질문 처리 (RAG 포함)
 */
export interface ChatQueryResponse {
  // RAG 응답인 경우
  answer?: string;
  sources?: Array<{
    documentId: string | number;
    score?: number;
    title?: string;
  }>;
  // 일반 응답인 경우
  message?: string;
  type?: string;
  metadata?: {
    sources?: Array<{
      documentId: string | number;
      score?: number;
      title?: string;
    }>;
    shouldHandoff?: boolean;
    [key: string]: any;
  };
}

export async function queryChat(
  message: string,
  conversationId?: number,
  userId?: string,
  storeId: number = 1
): Promise<ChatQueryResponse> {
  const response = await post<ApiResponse<ChatQueryResponse>>(
    '/api/chat/query',
    { message, conversationId, userId, storeId }
  );
  return response.data;
}