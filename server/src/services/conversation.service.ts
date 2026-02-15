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
