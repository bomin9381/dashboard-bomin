/**
 * 대화 세션 서비스
 */

import { pool } from '../db/pool.js';

export interface CreateConversationInput {
  storeId: number;
  channelId: number;
  userId?: string;
}

export interface Conversation {
  id: number;
  storeId: number;
  channelId: number;
  userId: string | null;
  status: string;
  startedAt: Date;
  endedAt: Date | null;
  inquiryType: string | null;
  satisfactionScore: number | null;
  resolved: boolean | null;
}

/**
 * 새 대화 세션 생성
 */
export async function createConversation(
  input: CreateConversationInput
): Promise<Conversation> {
  const client = await pool.connect();
  
  try {
    const result = await client.query(
      `INSERT INTO conversations (store_id, channel_id, user_id, status)
       VALUES ($1, $2, $3, 'active')
       RETURNING *`,
      [input.storeId, input.channelId, input.userId || null]
    );
    
    const row = result.rows[0];
    return {
      id: parseInt(row.id, 10),
      storeId: parseInt(row.store_id, 10),
      channelId: parseInt(row.channel_id, 10),
      userId: row.user_id,
      status: row.status,
      startedAt: row.started_at,
      endedAt: row.ended_at,
      inquiryType: row.inquiry_type,
      satisfactionScore: row.satisfaction_score,
      resolved: row.resolved,
    };
  } finally {
    client.release();
  }
}

/**
 * 대화 세션 조회
 */
export async function getConversation(id: number): Promise<Conversation | null> {
  const result = await pool.query(
    `SELECT * FROM conversations WHERE id = $1`,
    [id]
  );
  
  if (result.rows.length === 0) {
    return null;
  }
  
  const row = result.rows[0];
  return {
    id: parseInt(row.id, 10),
    storeId: parseInt(row.store_id, 10),
    channelId: parseInt(row.channel_id, 10),
    userId: row.user_id,
    status: row.status,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    inquiryType: row.inquiry_type,
    satisfactionScore: row.satisfaction_score,
    resolved: row.resolved,
  };
}

/**
 * 대화 세션 종료
 */
export async function closeConversation(id: number): Promise<void> {
  await pool.query(
    `UPDATE conversations 
     SET status = 'closed', ended_at = NOW()
     WHERE id = $1`,
    [id]
  );
}

/**
 * 대화 세션의 문의 유형 업데이트
 * 처음 분류된 유형만 저장 (나중에 바뀌어도 유지)
 */
export async function updateConversationInquiryType(
  conversationId: number | null | undefined,
  inquiryType: string
): Promise<void> {
  console.log('[Inquiry] UPDATE 시도:', { conversationId, inquiryType, conversationIdType: typeof conversationId });
  
  if (!conversationId) {
    console.log('[Inquiry] ⚠️ conversationId 없음 - 업데이트 스킵');
    return; // conversationId가 없으면 업데이트하지 않음
  }

  // conversationId를 정수로 변환 (string일 경우 대비)
  const id = typeof conversationId === 'string' ? parseInt(conversationId, 10) : conversationId;
  
  if (isNaN(id)) {
    console.error('[Inquiry] ❌ conversationId가 유효한 숫자가 아님:', conversationId);
    return;
  }

  const result = await pool.query(
    `UPDATE conversations 
     SET inquiry_type = $1 
     WHERE id = $2 AND inquiry_type IS NULL`,
    [inquiryType, id]
  );
  
  console.log('[Inquiry] UPDATE 결과:', { 
    rowCount: result.rowCount, 
    inquiryType, 
    conversationId: id 
  });
  
  if (result.rowCount === 0) {
    // inquiry_type이 이미 설정되어 있거나 id가 없는 경우
    const checkResult = await pool.query(
      `SELECT id, inquiry_type FROM conversations WHERE id = $1`,
      [id]
    );
    if (checkResult.rows.length > 0) {
      console.log('[Inquiry] ℹ️ 이미 inquiry_type이 설정됨:', checkResult.rows[0].inquiry_type);
    } else {
      console.log('[Inquiry] ⚠️ conversation을 찾을 수 없음:', id);
    }
  }
}