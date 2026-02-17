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
  // 받은 데이터 로그
  console.log('[Handoff] createHandoffTicket 호출:', {
    conversationId: input.conversationId,
    storeId: input.storeId,
    contactInfo: input.contactInfo,
    inquiry: input.inquiry?.substring(0, 50),
  });

  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // handoff_tickets 테이블에 티켓 생성
    // ⚠️ contact_info가 NOT NULL이면 기본값 제공
    const contactInfo = input.contactInfo || '미제공';
    
    if (!input.conversationId) {
      console.warn('[Handoff] ⚠️ conversationId 없음 - 대화 세션 연결 불가');
    }
    
    const insertParams = [
      input.conversationId || null, // NULL 허용 (외부 API 직접 호출 시)
      input.storeId,
      input.inquiry,
      contactInfo,
    ];
    
    console.log('[Handoff] INSERT 파라미터:', {
      conversation_id: insertParams[0],
      store_id: insertParams[1],
      inquiry: insertParams[2]?.substring(0, 50),
      contact_info: insertParams[3],
    });
    
    const result = await client.query(
      `INSERT INTO handoff_tickets (conversation_id, store_id, inquiry, contact_info, status)
       VALUES ($1, $2, $3, $4, 'pending')
       RETURNING *`,
      insertParams
    );
    
    console.log('[Handoff] 티켓 생성 완료:', {
      id: result.rows[0]?.id,
      conversation_id: result.rows[0]?.conversation_id,
      contact_info: result.rows[0]?.contact_info,
      inquiry: result.rows[0]?.inquiry?.substring(0, 50),
      created_at: result.rows[0]?.created_at,
    });
    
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
    
    return mapRowToTicket(result.rows[0]);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * DB row를 HandoffTicket 인터페이스로 변환 (snake_case → camelCase)
 */
function mapRowToTicket(row: any): HandoffTicket {
  return {
    id: parseInt(row.id, 10),
    conversationId: row.conversation_id ? parseInt(row.conversation_id, 10) : null,
    storeId: parseInt(row.store_id, 10),
    status: row.status,
    inquiry: row.inquiry,
    contactInfo: row.contact_info || undefined,
    assignedTo: row.assigned_to ? parseInt(row.assigned_to, 10) : undefined,
    createdAt: row.created_at,
  };
}

/**
 * 개별 이관 티켓 조회
 */
export async function getTicketById(ticketId: number): Promise<HandoffTicket | null> {
  const result = await pool.query(
    `SELECT * FROM handoff_tickets WHERE id = $1`,
    [ticketId]
  );
  
  if (result.rows.length === 0) {
    return null;
  }
  
  const ticket = mapRowToTicket(result.rows[0]);
  console.log('[Handoff] getTicketById 응답:', {
    id: ticket.id,
    conversationId: ticket.conversationId,
    contactInfo: ticket.contactInfo,
    inquiry: ticket.inquiry?.substring(0, 50),
    createdAt: ticket.createdAt,
  });
  
  return ticket;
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
  return result.rows.map(mapRowToTicket);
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
    
    return mapRowToTicket(result.rows[0]);
  } finally {
    client.release();
  }
}
