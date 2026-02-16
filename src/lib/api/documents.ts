/**
 * Documents API 클라이언트
 */

import { get, post, patch, del } from '../api';
import type { ApiResponse } from '@/types/admin';

export interface Document {
  id: number;
  store_id: number;
  title: string;
  content: string;
  vector_ids: string[];
  created_at: string;
}

export interface CreateDocumentInput {
  storeId?: number;
  title: string;
  content: string;
}

export interface UpdateDocumentInput {
  title?: string;
  content?: string;
}

/**
 * 문서 목록 조회
 */
export async function getDocuments(storeId?: number): Promise<Document[]> {
  const params = storeId ? `?storeId=${storeId}` : '';
  const response = await get<ApiResponse<Document[]>>(
    `/api/documents${params}`
  );
  return response.data;
}

/**
 * 문서 상세 조회
 */
export async function getDocument(id: number): Promise<Document> {
  const response = await get<ApiResponse<Document>>(
    `/api/documents/${id}`
  );
  return response.data;
}

/**
 * 문서 생성
 */
export async function createDocument(
  input: CreateDocumentInput
): Promise<Document> {
  const response = await post<ApiResponse<Document>>(
    '/api/documents',
    input
  );
  return response.data;
}

/**
 * 문서 수정
 */
export async function updateDocument(
  id: number,
  input: UpdateDocumentInput
): Promise<Document> {
  const response = await patch<ApiResponse<Document>>(
    `/api/documents/${id}`,
    input
  );
  return response.data;
}

/**
 * 문서 삭제
 */
export async function deleteDocument(id: number): Promise<void> {
  await del<ApiResponse<void>>(`/api/documents/${id}`);
}
