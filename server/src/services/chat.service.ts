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
  getProduct,
  formatTrackingResponse,
  formatMultipleTrackingResponse,
  OrderTrackingInfo
} from './owner.service';
import { handleRAG } from './rag.service';
import { createHandoffTicket } from './handoff.service';
import { updateConversationInquiryType } from './conversation.service';

export interface ChatResponse {
  message: string;
  type: 'text' | 'card' | 'form';
  savedToDb?: boolean; // RAG 등 내부에서 이미 DB 저장한 경우 true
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
  storeId: number = 1,
  conversationHistory?: Array<{ role: string; content: string }> // 대화 맥락 추가
): Promise<ChatResponse> {
  console.log('[Inquiry] handleChatQuery 시작:', {
    conversationId,
    userId,
    messagePreview: userMessage.substring(0, 50),
  });
  
  // ✅ 버그 4: pendingHandoff 먼저 확인 (intent 분류 전)
  const isPendingHandoff = conversationHistory?.some(
    msg => msg.content.includes('연락처와 문의 내용을 입력해주세요') && msg.role === 'assistant'
  );
  
  if (isPendingHandoff) {
    // 바로 2단계 handoff 처리 (intent 분류 스킵)
    console.log('[Chat] pendingHandoff 감지 - intent 분류 스킵하고 바로 handoff 처리');
    // inquiry_type 업데이트 (handoff는 이미 1단계에서 설정됨)
    await updateConversationInquiryType(conversationId, '상담 이관');
    const response = await handleHandoffStep2(userMessage, conversationId, storeId);
    return response;
  }
  
  // 1. 의도 분기 (GPT 기반)
  const intent = await classifyIntent(userMessage, userId);
  console.log('[Inquiry] intent 분류 완료:', { type: intent.type, conversationId });
  
  // greeting_start 처리
  if (intent.type === 'greeting_start') {
    // greeting은 inquiry_type 업데이트 안 함 (일반 인사)
    return {
      message: '안녕하세요! 😊 무엇을 도와드릴까요?\n\n' +
               '• 배송조회\n' +
               '• 반품/교환 문의\n' +
               '• 상품 문의\n' +
               '• 상담원 연결',
      type: 'text',
      savedToDb: false,
    };
  }
  
  // greeting_end 처리
  if (intent.type === 'greeting_end') {
    // greeting은 inquiry_type 업데이트 안 함
    return {
      message: '도움이 되었으면 좋겠습니다 😊\n또 궁금한 점이 있으시면 언제든지 문의해주세요!',
      type: 'text',
      savedToDb: false,
    };
  }
  
  // out_of_scope 처리
  if (intent.type === 'out_of_scope') {
    // 범위 밖 질문은 '기타'로 분류
    await updateConversationInquiryType(conversationId, '기타');
    return {
      message: '죄송해요, 그 부분은 제가 도움드리기 어렵네요 😅\n\n' +
              '쇼핑몰 관련 질문을 도와드리고 있어요!\n' +
              '배송조회, 반품/교환, 상품 문의, 상담원 연결이 가능합니다.',
      type: 'text',
      savedToDb: false,
    };
  }
  
  // 2. 의도별 처리
  console.log('[Chat] intent.type:', intent.type, 'conversationId:', conversationId);
  
  switch (intent.type) {
    case 'tracking': {
      console.log('[Inquiry] tracking 감지, conversationId:', conversationId);
      if (conversationId) {
        await updateConversationInquiryType(conversationId, '배송조회');
        console.log('[Inquiry] 배송조회 UPDATE 완료');
      } else {
        console.warn('[Inquiry] ⚠️ conversationId 없어서 배송조회 UPDATE 스킵');
      }
      return {
        ...await handleTracking(intent, userId),
        savedToDb: false, // 메시지 저장 필요 (라우트에서 처리)
      };
    }
    
    case 'product': {
      console.log('[Inquiry] product 감지, conversationId:', conversationId);
      if (conversationId) {
        await updateConversationInquiryType(conversationId, '상품문의');
        console.log('[Inquiry] 상품문의 UPDATE 완료');
      } else {
        console.warn('[Inquiry] ⚠️ conversationId 없어서 상품문의 UPDATE 스킵');
      }
      return {
        ...await handleProduct(intent, conversationHistory),
        savedToDb: false, // 메시지 저장 필요 (라우트에서 처리)
      };
    }
    
    case 'handoff': {
      console.log('[Inquiry] handoff 감지, conversationId:', conversationId);
      if (conversationId) {
        await updateConversationInquiryType(conversationId, '상담 이관');
        console.log('[Inquiry] 상담 이관 UPDATE 완료');
      } else {
        console.warn('[Inquiry] ⚠️ conversationId 없어서 상담 이관 UPDATE 스킵');
      }
      // 상담원 연결 2단계 처리
      return await handleHandoffWithSteps(userMessage, conversationId, storeId, conversationHistory);
    }
    
    case 'faq':
    default: {
      console.log('[Inquiry] faq/default 감지, conversationId:', conversationId);
      if (conversationId) {
        await updateConversationInquiryType(conversationId, 'FAQ');
        console.log('[Inquiry] FAQ UPDATE 완료');
      } else {
        console.warn('[Inquiry] ⚠️ conversationId 없어서 FAQ UPDATE 스킵');
      }
      // RAG 호출 시 대화 맥락 포함
      const ragResponse = await handleRAG(
        userMessage, 
        conversationId, 
        storeId,
        conversationHistory // 대화 맥락 전달
      );
      
      // ✅ 수정 1: RAG 실패 시 자동 상담원 연결 제거
      if (ragResponse.metadata?.shouldHandoff) {
        return {
          message: '죄송합니다. 정확한 답변을 드리기 어렵네요. 😥\n\n' +
                   '상담원 연결이 필요하시면 "상담원 연결"이라고 입력해주세요.',
          type: 'text',
          savedToDb: false,
        };
      }
      
      return ragResponse;
    }
  }
}

/**
 * 배송조회 처리
 * 
 * 🎯 MVP 전략: 로그인 없이 회원 ID 입력 방식
 * - 송장번호가 있으면 바로 조회
 * - 회원 ID가 있으면 해당 회원의 주문 조회
 * - 둘 다 없으면 회원 ID 입력 요청
 */
async function handleTracking(
  intent: { type: IntentType; metadata?: any },
  userId?: string
): Promise<ChatResponse> {
  try {
    // 1. 송장번호가 직접 제공된 경우 (가장 우선)
    if (intent.metadata?.trackingNumber) {
      const shipment = await getShipmentByTracking(intent.metadata.trackingNumber);
      const message = formatTrackingResponse(shipment, { includeDetails: true });
      
      return {
        message,
        type: 'text',
        metadata: { shipment },
      };
    }
    
    // 2. 회원 ID 확인 (userId 또는 metadata.memberId)
    const memberId = userId || intent.metadata?.memberId;
    
    if (!memberId) {
      // 회원 ID가 없으면 입력 요청 (확인 방법 안내 포함)
      return {
        message: '배송조회를 도와드릴게요! 😊\n\n' +
                 '회원 ID를 입력해주세요. (예: USR-0001)\n\n' +
                 '💡 회원 ID는 마이페이지 → 회원정보에서 확인 가능합니다.',
        type: 'text',
        metadata: {
          requiresMemberId: true, // 프론트엔드에서 회원 ID 입력 UI 표시 가능
        },
      };
    }
    
    // 3. 회원 ID로 주문 조회
    const orders = await getMemberOrders(memberId);
    
    if (orders.length === 0) {
      return {
        message: `회원 ID ${memberId}의 배송 중인 주문이 없습니다.`,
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
      metadata: { orders, memberId },
    };
    
  } catch (error: any) {
    // 404 에러: 회원 ID를 찾을 수 없음
    if (error.response?.status === 404) {
      return {
        message: '입력하신 회원 ID를 찾을 수 없습니다.\n\n' +
                 '• 회원 ID 형식을 확인해주세요. (예: USR-0001)\n' +
                 '• 회원 ID는 마이페이지 → 회원정보에서 확인 가능합니다.',
        type: 'text',
      };
    }
    
    return {
      message: `배송조회 중 오류가 발생했습니다: ${error.message}`,
      type: 'text',
    };
  }
}

/**
 * 대화 맥락에서 마지막 상품 ID 추출
 */
function getLastProductId(history?: Array<{ role: string; content: string }>): string | null {
  if (!history || history.length === 0) return null;
  
  // 최근 어시스턴트 메시지에서 상품 ID 패턴 추출
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].role === 'assistant') {
      const match = history[i].content.match(/PRD-\d+/);
      if (match) return match[0];
    }
  }
  return null;
}

/**
 * 상품 정보 포맷팅
 */
function formatProductResponse(product: any): ChatResponse {
  const message = `📦 상품 정보\n\n` +
    `상품명: ${product.name}\n` +
    `브랜드: ${product.brand}\n` +
    `카테고리: ${product.category}\n` +
    `정가: ${product.originalPrice.toLocaleString()}원\n` +
    `판매가: ${product.salePrice.toLocaleString()}원 (${product.discountRate}% 할인)\n` +
    `재고: ${product.stock}개\n` +
    `평점: ${product.rating} (리뷰 ${product.reviewCount}개)\n` +
    `판매수: ${product.salesCount}개\n\n` +
    `${product.description}`;
  
  return {
    message,
    type: 'text',
    metadata: { product },
  };
}

/**
 * 상품문의 처리
 */
async function handleProduct(
  intent: { type: IntentType; metadata?: any },
  conversationHistory?: Array<{ role: string; content: string }>
): Promise<ChatResponse> {
  try {
    // ✅ 버그 3: 맥락에서 productId 추출
    const productId = intent.metadata?.productId 
      || getLastProductId(conversationHistory)  // ← 맥락에서 추출
      || null;
    
    // ✅ 버그 2: 상품명으로 검색
    if (!productId && intent.metadata?.productName) {
      const { searchProductByName } = await import('./owner.service.js');
      const products = await searchProductByName(intent.metadata.productName);
      
      if (products.length === 0) {
        return {
          message: '해당 상품을 찾을 수 없습니다. 상품 ID로 다시 시도해주세요. (예: PRD-0001)',
          type: 'text',
        };
      }
      
      if (products.length === 1) {
        return formatProductResponse(products[0]);
      }
      
      // 여러 개면 목록 출력
      const list = products.map((p, i) => `${i + 1}. ${p.name} (${p.productId})`).join('\n');
      return {
        message: `아래 상품 중 어떤 상품인가요?\n\n${list}`,
        type: 'text',
      };
    }
    
    // productId가 없으면 상품명 물어보기
    if (!productId) {
      return {
        message: '어떤 상품에 대해 문의하시나요?\n상품명이나 상품 ID를 입력해주세요.\n예: PRD-0001 또는 "슬림핏 청바지"',
        type: 'text',
        metadata: { requiresProductId: true },
      };
    }
    
    const product = await getProduct(productId);
    return formatProductResponse(product);
  } catch (error: any) {
    return {
      message: `상품 조회 중 오류가 발생했습니다: ${error.message}`,
      type: 'text',
    };
  }
}

/**
 * 연락처와 문의 내용 파싱
 */
function parseContactInfo(message: string): { phone: string; inquiry: string } | null {
  // 패턴 1: "010-1234-5678 / 문의내용"
  // 패턴 2: "010-1234-5678/문의내용" (공백 없음)
  // 패턴 3: "01012345678 문의내용"
  // 패턴 4: "010-1234-5678\n문의내용"
  
  const phonePattern = /(\d{2,3}[-\s]?\d{3,4}[-\s]?\d{4})/;
  const phoneMatch = message.match(phonePattern);
  
  if (!phoneMatch) return null;
  
  const phone = phoneMatch[1].replace(/\s/g, '-'); // 공백을 하이픈으로 통일
  // 전화번호 이후 텍스트를 문의 내용으로
  const inquiry = message
    .replace(phoneMatch[0], '')
    .replace(/^[\s\/\-\n]+/, '')
    .trim() || '문의 내용 미제공';
  
  return { phone, inquiry };
}

/**
 * 상담원 연결 2단계 처리 (연락처 입력 후)
 */
async function handleHandoffStep2(
  userMessage: string,
  conversationId?: number,
  storeId: number = 1
): Promise<ChatResponse> {
  try {
    // ✅ 수정 2: 연락처 파싱 개선
    const parsed = parseContactInfo(userMessage);
    
    console.log('[Handoff] 2단계 parsed:', parsed);
    console.log('[Handoff] 2단계 conversationId:', conversationId);
    console.log('[Handoff] 2단계 storeId:', storeId);
    
    if (!parsed) {
      // 전화번호 형식이 맞지 않으면 다시 요청
      return {
        message: '전화번호 형식이 올바르지 않습니다.\n\n' +
                 '다음 형식으로 입력해주세요:\n' +
                 '010-1234-5678 / 문의내용',
        type: 'text',
        savedToDb: false,
        metadata: { pendingHandoff: true },
      };
    }
    
    const { phone, inquiry } = parsed;
    
    console.log(`[Handoff] 2단계: conversationId=${conversationId}, contactInfo="${phone}", inquiry="${inquiry.substring(0, 50)}"`);
    
    if (!conversationId) {
      console.warn('[Handoff] ⚠️ conversationId 없음 - 대화 세션 연결 불가');
    }
    
    const ticketData = {
      conversationId: conversationId ?? null,  // ← null 아닌지 확인
      storeId,
      contactInfo: phone,    // ← 실제 전화번호
      inquiry: inquiry,       // ← 실제 문의내용
    };
    
    console.log('[Handoff] createHandoffTicket 호출 전 데이터:', ticketData);
    
    const ticket = await createHandoffTicket(ticketData);
    
    return {
      message: '상담원 연결 요청이 접수되었습니다. 담당자가 곧 연락드리겠습니다.',
      type: 'text',
      savedToDb: false,
      metadata: { ticketId: ticket.id },
    };
  } catch (error: any) {
    console.error(`[Handoff] 처리 실패:`, error);
    return {
      message: `상담원 연결 중 오류가 발생했습니다: ${error.message}`,
      type: 'text',
      savedToDb: false,
    };
  }
}

/**
 * 상담원 연결 처리 (2단계)
 * 
 * 1단계: "상담원 연결해주세요" → 연락처 입력 요청
 * 2단계: "010-xxxx / 문의내용" → 티켓 생성
 */
async function handleHandoffWithSteps(
  userMessage: string,
  conversationId?: number,
  storeId: number = 1,
  conversationHistory?: Array<{ role: string; content: string }>
): Promise<ChatResponse> {
  try {
    // 이전 대화에서 pendingHandoff 상태 확인
    const hasPendingHandoff = conversationHistory?.some(
      msg => msg.role === 'assistant' && msg.content.includes('연락처와 문의 내용')
    );
    
    // 2단계: 연락처와 문의 내용이 포함된 경우
    if (hasPendingHandoff || /(\d{2,3}-\d{3,4}-\d{4}|\d{10,11})/.test(userMessage)) {
      // 2단계 처리 함수 호출
      return await handleHandoffStep2(userMessage, conversationId, storeId);
    }
    
    // 1단계: 연락처 입력 요청
    console.log(`[Handoff] 1단계: 연락처 입력 요청`);
    
    return {
      message: '상담원 연결을 도와드리겠습니다.\n\n연락처와 문의 내용을 입력해주세요.\n예시: 010-1234-5678 / 주문 취소가 안됩니다',
      type: 'text',
      savedToDb: false,
      metadata: { pendingHandoff: true },
    };
  } catch (error: any) {
    console.error(`[Handoff] 처리 실패:`, error);
    return {
      message: `상담원 연결 중 오류가 발생했습니다: ${error.message}`,
      type: 'text',
      savedToDb: false,
    };
  }
}
