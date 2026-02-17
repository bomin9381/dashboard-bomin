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
  // ✅ 수정 2: INSERT 시도 로그 추가
  console.log('[Message] INSERT 시도:', {
    conversationId: input.conversationId,
    role: input.role,
    contentLength: input.content.length,
    messageType: input.messageType || 'text',
  });
  
  const client = await pool.connect();
  
  try {
    // 타임존 UTC로 설정 (각 쿼리마다)
    await client.query("SET timezone = 'UTC'");
    
    const result = await client.query(
      `INSERT INTO messages (conversation_id, role, content, message_type, attachment_url, created_at)
       VALUES ($1, $2, $3, $4, $5, NOW() AT TIME ZONE 'UTC')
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
    
    // createdAt을 ISO 형식 문자열로 변환 (UTC 명시)
    const createdAt = row.created_at instanceof Date 
      ? row.created_at.toISOString() 
      : typeof row.created_at === 'string'
      ? new Date(row.created_at).toISOString()
      : row.created_at;
    
    const savedMessage = {
      id: parseInt(row.id, 10),
      conversationId: parseInt(row.conversation_id, 10),
      role: row.role,
      content: row.content,
      messageType: row.message_type,
      attachmentUrl: row.attachment_url,
      createdAt: createdAt,
    };
    
    // ✅ 수정 2: INSERT 완료 로그 추가
    console.log('[Message] INSERT 완료:', {
      id: savedMessage.id,
      conversationId: savedMessage.conversationId,
      role: savedMessage.role,
    });
    
    return savedMessage;
  } catch (error: any) {
    // ✅ 수정 2: INSERT 실패 로그 추가
    console.error('[Message] INSERT 실패:', {
      message: error.message,
      code: error.code,
      detail: error.detail,
      conversationId: input.conversationId,
      role: input.role,
    });
    throw error;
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
  
  return result.rows.map((row) => {
    // createdAt을 ISO 형식 문자열로 변환 (UTC 명시)
    // PostgreSQL의 timestamp는 UTC이므로 ISO 형식으로 변환
    let createdAt: string;
    
    if (row.created_at instanceof Date) {
      createdAt = row.created_at.toISOString();
    } else if (typeof row.created_at === 'string') {
      // PostgreSQL timestamp 형식: '2026-02-17 11:46:22' (UTC)
      // ISO 형식으로 변환: '2026-02-17T11:46:22.000Z'
      const date = new Date(row.created_at);
      createdAt = date.toISOString();
    } else {
      createdAt = row.created_at;
    }
    
    // 디버깅 로그 (개발 환경에서만)
    if (process.env.NODE_ENV === 'development' && result.rows.length > 0 && result.rows.indexOf(row) === 0) {
      console.log('[Message Service] createdAt 변환:', {
        원본: row.created_at,
        타입: typeof row.created_at,
        변환후: createdAt,
      });
    }
    
    return {
      id: parseInt(row.id, 10),
      conversationId: parseInt(row.conversation_id, 10),
      role: row.role,
      content: row.content,
      messageType: row.message_type,
      attachmentUrl: row.attachment_url,
      createdAt: createdAt,
    };
  });
}
