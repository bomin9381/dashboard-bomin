/**
 * 대시보드 KPI 서비스
 * 
 * PostgreSQL 집계 쿼리로 대시보드 통계 제공
 */

import { pool } from '../db/pool.js';

export interface DashboardStats {
  todayConversations: number;
  todayMessages: number;
  activeConversations: number;
  pendingTickets: number;
  averageResponseTime: number; // 분 단위
  averageSatisfaction: number;
  resolutionRate: number; // 퍼센트
}

export interface ChannelStats {
  channelType: string;
  count: number;
}

export interface InquiryTypeStats {
  inquiryType: string;
  count: number;
}

export interface PendingTicket {
  id: number;
  conversationId: number | null;
  storeId: number;
  inquiry: string;
  contactInfo: string | null;
  status: string;
  assignedTo: number | null;
  createdAt: Date;
}

/**
 * 전체 통계 조회
 */
export async function getDashboardStats(): Promise<DashboardStats> {
  const client = await pool.connect();
  
  try {
    // 오늘 상담 건수 (KST 기준)
    const todayConvResult = await client.query(
      `SELECT COUNT(*) as count
       FROM conversations
       WHERE DATE((started_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul') = 
             DATE((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Seoul'))`
    );
    const todayConversations = parseInt(todayConvResult.rows[0].count, 10);
    
    // 오늘 메시지 수 (KST 기준)
    const todayMsgResult = await client.query(
      `SELECT COUNT(*) as count
       FROM messages m
       JOIN conversations c ON m.conversation_id = c.id
       WHERE DATE((c.started_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul') = 
             DATE((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Seoul'))`
    );
    const todayMessages = parseInt(todayMsgResult.rows[0].count, 10);
    
    // 활성 대화 수
    const activeConvResult = await client.query(
      `SELECT COUNT(*) as count
       FROM conversations
       WHERE status = 'active'`
    );
    const activeConversations = parseInt(activeConvResult.rows[0].count, 10);
    
    // 대기 중인 이관 티켓 수
    const pendingTicketsResult = await client.query(
      `SELECT COUNT(*) as count
       FROM handoff_tickets
       WHERE status = 'pending'`
    );
    const pendingTickets = parseInt(pendingTicketsResult.rows[0].count, 10);
    
    // 평균 응답 시간 (분) - KST 기준
    const avgResponseResult = await client.query(
      `SELECT AVG(EXTRACT(EPOCH FROM (ended_at - started_at)) / 60) as avg_minutes
       FROM conversations
       WHERE ended_at IS NOT NULL 
         AND DATE((started_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul') = 
             DATE((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Seoul'))`
    );
    const averageResponseTime = parseFloat(avgResponseResult.rows[0].avg_minutes || '0');
    
    // 평균 만족도 - KST 기준
    const avgSatisfactionResult = await client.query(
      `SELECT AVG(satisfaction_score) as avg_score
       FROM conversations
       WHERE satisfaction_score IS NOT NULL 
         AND DATE((started_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul') = 
             DATE((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Seoul'))`
    );
    const averageSatisfaction = parseFloat(avgSatisfactionResult.rows[0].avg_score || '0');
    
    // 해결률 (%) - KST 기준
    const resolutionResult = await client.query(
      `SELECT 
         COUNT(CASE WHEN resolved = true THEN 1 END) * 100.0 / 
         NULLIF(COUNT(CASE WHEN resolved IS NOT NULL THEN 1 END), 0) as rate
       FROM conversations
       WHERE DATE((started_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul') = 
             DATE((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Seoul'))`
    );
    const resolutionRate = parseFloat(resolutionResult.rows[0].rate || '0');
    
    return {
      todayConversations,
      todayMessages,
      activeConversations,
      pendingTickets,
      averageResponseTime: Math.round(averageResponseTime * 10) / 10, // 소수점 1자리
      averageSatisfaction: Math.round(averageSatisfaction * 10) / 10,
      resolutionRate: Math.round(resolutionRate * 10) / 10,
    };
  } finally {
    client.release();
  }
}

/**
 * 채널별 통계 조회
 */
export async function getChannelStats(): Promise<ChannelStats[]> {
  const result = await pool.query(
    `SELECT ch.channel_type, COUNT(c.id) as count
     FROM conversations c
     JOIN channels ch ON c.channel_id = ch.id
     WHERE DATE((c.started_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul') = 
           DATE((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Seoul'))
     GROUP BY ch.channel_type
     ORDER BY count DESC`
  );
  
  return result.rows.map((row) => ({
    channelType: row.channel_type,
    count: parseInt(row.count, 10),
  }));
}

/**
 * 문의 유형별 통계 조회
 */
export async function getInquiryTypeStats(): Promise<InquiryTypeStats[]> {
  const result = await pool.query(
    `SELECT inquiry_type, COUNT(*) as count
     FROM conversations
     WHERE DATE((started_at AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Seoul') = 
           DATE((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Seoul'))
       AND inquiry_type IS NOT NULL
     GROUP BY inquiry_type
     ORDER BY count DESC`
  );
  
  return result.rows.map((row) => ({
    inquiryType: row.inquiry_type,
    count: parseInt(row.count, 10),
  }));
}

/**
 * 이관 대기 티켓 조회
 */
export async function getPendingTickets(): Promise<PendingTicket[]> {
  const result = await pool.query(
    `SELECT id, conversation_id, store_id, inquiry, contact_info, status, assigned_to, created_at
     FROM handoff_tickets
     WHERE status = 'pending'
     ORDER BY created_at ASC
     LIMIT 50`
  );
  
  return result.rows.map((row) => ({
    id: parseInt(row.id, 10),
    conversationId: row.conversation_id ? parseInt(row.conversation_id, 10) : null,
    storeId: parseInt(row.store_id, 10),
    inquiry: row.inquiry,
    contactInfo: row.contact_info,
    status: row.status,
    assignedTo: row.assigned_to ? parseInt(row.assigned_to, 10) : null,
    createdAt: row.created_at,
  }));
}
