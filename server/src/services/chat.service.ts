/**
 * 채팅 처리 메인 로직
 * 
 * 의도 분기 → 적절한 처리 경로로 라우팅
 * 
 * ⚠️ 중요: userId 검증 로직 포함
 */

import { classifyIntent, IntentType } from './intent.service';
import { 
  getMemberOrders, 
  getShipmentByTracking,
  formatTrackingResponse,
  formatMultipleTrackingResponse,
  OrderTrackingInfo
} from './owner.service';
import { handleRAG } from './rag.service';
import { createHandoffTicket } from './handoff.service';

export interface ChatResponse {
  message: string;
  type: 'text' | 'card' | 'form';
  metadata?: any;
}

/**
 * 채팅 질문 처리 메인 함수
 * 
 * @param userMessage 사용자 메시지
 * @param userId 로그인한 사용자 ID (선택)
 * @param conversationId 대화 세션 ID
 * @param storeId 업체 ID
 */
export async function handleChatQuery(
  userMessage: string,
  userId?: string,
  conversationId?: number,
  storeId: number = 1
): Promise<ChatResponse> {
  // 1. 의도 분기
  const intent = classifyIntent(userMessage, userId);
  
  // 2. 의도별 처리
  switch (intent.type) {
    case 'tracking':
      return await handleTracking(intent, userId);
    
    case 'product':
      return await handleProduct(intent);
    
    case 'handoff':
      return await handleHandoff(userMessage, conversationId, storeId);
    
    case 'faq':
    default:
      return await handleRAG(userMessage, conversationId, storeId);
  }
}

/**
 * 배송조회 처리
 * 
 * ⚠️ 중요: userId 검증 필수
 */
async function handleTracking(
  intent: { type: IntentType; metadata?: any },
  userId?: string
): Promise<ChatResponse> {
  // 🔴 보안: userId 없으면 처리 불가
  if (!userId) {
    return {
      message: '로그인 후 배송조회가 가능합니다. 먼저 로그인해주세요.',
      type: 'text',
    };
  }
  
  try {
    // 송장번호가 직접 제공된 경우
    if (intent.metadata?.trackingNumber) {
      const shipment = await getShipmentByTracking(intent.metadata.trackingNumber);
      const message = formatTrackingResponse(shipment, { includeDetails: true });
      
      return {
        message,
        type: 'text',
        metadata: { shipment },
      };
    }
    
    // 회원 ID로 주문 조회
    const orders = await getMemberOrders(userId);
    
    if (orders.length === 0) {
      return {
        message: '배송 중인 주문이 없습니다.',
        type: 'text',
      };
    }
    
    // 🎯 UX 전략: 여러 주문 처리
    // 옵션 1: 가장 최근 주문만 (기본값)
    // 옵션 2: 배송 중인 주문만
    // 옵션 3: 전체 주문 리스트
    
    // 여기서는 "배송 중인 주문만" 표시 (추후 옵션으로 확장 가능)
    const message = formatMultipleTrackingResponse(orders, 'in_progress');
    
    return {
      message,
      type: 'text',
      metadata: { orders },
    };
    
  } catch (error: any) {
    return {
      message: `배송조회 중 오류가 발생했습니다: ${error.message}`,
      type: 'text',
    };
  }
}

/**
 * 상품문의 처리
 */
async function handleProduct(
  intent: { type: IntentType; metadata?: any }
): Promise<ChatResponse> {
  // TODO: 상품 정보 조회 로직 구현
  // const product = await getProduct(intent.metadata?.productId);
  
  return {
    message: '상품문의 기능은 준비 중입니다.',
    type: 'text',
  };
}

/**
 * 상담원 연결 처리
 */
async function handleHandoff(
  userMessage: string,
  conversationId?: number,
  storeId: number = 1
): Promise<ChatResponse> {
  try {
    const ticket = await createHandoffTicket({
      conversationId: conversationId || null,
      storeId,
      inquiry: userMessage,
    });
    
    return {
      message: '상담원 연결 요청이 접수되었습니다. 담당자가 곧 연락드리겠습니다.',
      type: 'text',
      metadata: { ticketId: ticket.id },
    };
  } catch (error: any) {
    return {
      message: `상담원 연결 중 오류가 발생했습니다: ${error.message}`,
      type: 'text',
    };
  }
}
