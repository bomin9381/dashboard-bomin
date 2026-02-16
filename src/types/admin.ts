/**
 * 어드민 대시보드 공통 타입 정의
 * - 팀원: 리드, 통계, 문서, 실시간 데이터 등 필요한 인터페이스를 여기서 정의/확장하세요.
 */

/** 리드(고객 문의) 기본 정보 */
export interface Lead {
  id: string;
  name: string;
  model?: string;
  inquiryType?: string;
  lastResponseTime?: string;
  status: string;
}

/** 대시보드 요약 통계 한 항목 */
export interface SummaryStat {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: { value: number; isPositive: boolean };
}

/** 차트 데이터 포인트 (시간대별 등) */
export interface ChartDataPoint {
  label: string;
  value: number;
  [key: string]: string | number;
}

/** 문서 업데이트 항목 (문서 업데이트 관리 페이지용) */
export interface DocumentUpdate {
  id: string;
  title: string;
  updatedAt: string;
  status?: "draft" | "published";
}

/** 문서 (FAQ/공지사항) */
export interface Document {
  id: number;
  store_id: number;
  title: string;
  content: string;
  vector_ids: string[];
  created_at: string;
}

/** 실시간 현황 항목 (데이터 실시간 현황 페이지용) */
export interface RealtimeMetric {
  id: string;
  name: string;
  value: string | number;
  unit?: string;
  updatedAt?: string;
}

/** 대시보드 통계 (백엔드 API 응답) */
export interface DashboardStats {
  todayConversations: number;
  todayMessages: number;
  activeConversations: number;
  pendingTickets: number;
  averageResponseTime: number;
  averageSatisfaction: number;
  resolutionRate: number;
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
  createdAt: string;
}

/** API 응답 래퍼 */
export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}
