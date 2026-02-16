/**
 * 상담원 이관 서비스
 */

import { pool } from '../db/pool.js';

export interface HandoffTicketInput {
  conversationId: number | null;
  storeId: number;
  inquiry: string;
  contactInfo?: string;
}

export interface HandoffTicket {
  id: number;
  conversationId: number | null;
  storeId: number;
  status: string;
  inquiry: string;
  contactInfo?: string;
  assignedTo?: number;
  createdAt: Date;
}

/**
 * 이관 티켓 생성
 */
export async function createHandoffTicket(
  input: HandoffTicketInput
): Promise<HandoffTicket> {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // handoff_tickets 테이블에 티켓 생성
    // ⚠️ contact_info가 NOT NULL이면 기본값 제공
    const contactInfo = input.contactInfo || '미제공';
    
    const result = await client.query(
      `INSERT INTO handoff_tickets (conversation_id, store_id, inquiry, contact_info, status)
       VALUES ($1, $2, $3, $4, 'pending')
       RETURNING *`,
      [
        input.conversationId || null, // NULL 허용 (외부 API 직접 호출 시)
        input.storeId,
        input.inquiry,
        contactInfo,
      ]
    );
    
    // conversation이 있으면 상태 변경
    if (input.conversationId) {
      await client.query(
        `UPDATE conversations 
         SET status = 'handoff'
         WHERE id = $1`,
        [input.conversationId]
      );
    }
    
    await client.query('COMMIT');
    
    return result.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * 대기 중인 이관 티켓 조회
 */
export async function getPendingTickets(storeId?: number): Promise<HandoffTicket[]> {
  let query = `SELECT * FROM handoff_tickets WHERE status = 'pending'`;
  const params: any[] = [];
  
  if (storeId) {
    query += ` AND store_id = $1`;
    params.push(storeId);
  }
  
  query += ` ORDER BY created_at ASC`;
  
  const result = await pool.query(query, params);
  return result.rows;
}

/**
 * 이관 티켓 상태 업데이트
 */
export async function updateTicketStatus(
  ticketId: number,
  status: 'pending' | 'in_progress' | 'resolved',
  assignedTo?: number
): Promise<HandoffTicket> {
  const client = await pool.connect();
  
  try {
    const updates: string[] = ['status = $1'];
    const params: any[] = [status, ticketId];
    
    if (assignedTo !== undefined) {
      updates.push('assigned_to = $3');
      params.push(assignedTo);
    }
    
    const result = await client.query(
      `UPDATE handoff_tickets 
       SET ${updates.join(', ')}
       WHERE id = $2
       RETURNING *`,
      params
    );
    
    if (result.rows.length === 0) {
      throw new Error('티켓을 찾을 수 없습니다.');
    }
    
    return result.rows[0];
  } finally {
    client.release();
  }
}
