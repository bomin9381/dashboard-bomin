/**
 * 메시지 서비스
 */

import { pool } from '../db/pool.js';

export interface CreateMessageInput {
  conversationId: number;
  role: 'user' | 'assistant' | 'system';
  content: string;
  messageType?: 'text' | 'system' | 'image';
  attachmentUrl?: string;
}

export interface Message {
  id: number;
  conversationId: number;
  role: string;
  content: string;
  messageType: string;
  attachmentUrl: string | null;
  createdAt: Date;
}

/**
 * 메시지 저장
 */
export async function createMessage(
  input: CreateMessageInput
): Promise<Message> {
  const client = await pool.connect();
  
  try {
    const result = await client.query(
      `INSERT INTO messages (conversation_id, role, content, message_type, attachment_url)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        input.conversationId,
        input.role,
        input.content,
        input.messageType || 'text',
        input.attachmentUrl || null,
      ]
    );
    
    const row = result.rows[0];
    return {
      id: parseInt(row.id, 10),
      conversationId: parseInt(row.conversation_id, 10),
      role: row.role,
      content: row.content,
      messageType: row.message_type,
      attachmentUrl: row.attachment_url,
      createdAt: row.created_at,
    };
  } finally {
    client.release();
  }
}

/**
 * 대화 세션의 메시지 목록 조회
 */
export async function getMessagesByConversation(
  conversationId: number
): Promise<Message[]> {
  const result = await pool.query(
    `SELECT * FROM messages 
     WHERE conversation_id = $1 
     ORDER BY created_at ASC`,
    [conversationId]
  );
  
  return result.rows.map((row) => ({
    id: parseInt(row.id, 10),
    conversationId: parseInt(row.conversation_id, 10),
    role: row.role,
    content: row.content,
    messageType: row.message_type,
    attachmentUrl: row.attachment_url,
    createdAt: row.created_at,
  }));
}
