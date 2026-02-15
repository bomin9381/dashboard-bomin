/**
 * 의도 분기 서비스
 * 사용자 질문의 의도를 파악하여 적절한 처리 경로로 분기
 * 
 * 처리 경로:
 * 1. 배송조회 → Owner API 호출
 * 2. 상품문의 → Owner API 호출
 * 3. 상담원 연결 → Handoff 처리
 * 4. 일반 FAQ → RAG 처리
 */

export type IntentType = 
  | 'tracking'      // 배송조회
  | 'product'       // 상품문의
  | 'handoff'       // 상담원 연결
  | 'faq';          // 일반 FAQ

export interface IntentResult {
  type: IntentType;
  confidence: number;
  metadata?: {
    trackingNumber?: string;
    productId?: string;
    memberId?: string;
  };
}

/**
 * 배송조회 관련 키워드 (패턴 기반)
 * 
 * ⚠️ 주의: 너무 단순한 키워드만 사용하면
 * "배송비 얼마야?" 같은 질문도 tracking으로 잡힐 수 있음
 */
const TRACKING_PATTERNS = [
  // 명확한 배송조회 의도
  '배송조회',
  '배송 추적',
  '배송상태',
  '배송 상태',
  '배송 어디',
  '배송 어디있',
  '배송 어디에',
  
  // 송장번호 관련
  '송장',
  '송장번호',
  '운송장',
  '운송장번호',
  
  // 택배 위치 관련
  '택배 어디',
  '택배 어디있',
  '택배 어디에',
  '택배 위치',
  '택배 도착',
  
  // 도착 시기 관련
  '언제 와',
  '언제와',
  '언제 도착',
  '언제 도착해',
  '언제 올',
  '언제 오',
  '도착했',
  '도착했어',
  '도착했나',
  
  // 주문 조회 관련 (배송 맥락)
  '주문 배송',
  '주문 어디',
  '주문 상태',
  '주문조회',
  
  // 영어 키워드
  'tracking',
  'delivery status',
  'shipment',
];

/**
 * 배송조회 의도 확인 (패턴 매칭)
 * 
 * @param message 사용자 메시지
 * @returns 배송조회 의도인지 여부
 */
function isTrackingIntent(message: string): boolean {
  const lowerMessage = message.toLowerCase();
  
  // 패턴 매칭
  for (const pattern of TRACKING_PATTERNS) {
    if (lowerMessage.includes(pattern.toLowerCase())) {
      return true;
    }
  }
  
  // 송장번호 패턴 (10자리 이상 숫자)
  const trackingNumberPattern = /\d{10,}/;
  if (trackingNumberPattern.test(message)) {
    return true;
  }
  
  return false;
}

/**
 * 상품문의 관련 키워드
 */
const PRODUCT_KEYWORDS = [
  '상품', '제품', '물건', '재고', '품절', '구매',
  '가격', '할인', '리뷰', '평점', '사이즈', '색상'
];

/**
 * 상담원 연결 관련 키워드
 */
const HANDOFF_KEYWORDS = [
  '상담원', '직원', '담당자', '연결', '전화', '연락',
  '이관', '전달', '문의', '도와줘', '도움'
];

/**
 * 의도 분기 (키워드 기반)
 * 
 * @param userMessage 사용자 메시지
 * @param userId 로그인한 사용자 ID (선택)
 * @returns IntentResult
 */
export function classifyIntent(
  userMessage: string,
  userId?: string
): IntentResult {
  const message = userMessage.toLowerCase().trim();

  // 1. 배송조회 의도 확인 (패턴 기반)
  if (isTrackingIntent(message)) {
    // 송장번호 추출 시도 (10자리 이상 숫자)
    const trackingMatch = message.match(/\d{10,}/);
    const trackingNumber = trackingMatch ? trackingMatch[0] : undefined;

    return {
      type: 'tracking',
      confidence: 0.9, // 패턴 매칭이면 높은 신뢰도
      metadata: {
        trackingNumber,
        memberId: userId,
      },
    };
  }

  // 2. 상품문의 의도 확인
  const productScore = PRODUCT_KEYWORDS.filter(keyword =>
    message.includes(keyword.toLowerCase())
  ).length;

  if (productScore > 0) {
    // 상품ID 추출 시도 (PRD-로 시작하는 경우)
    const productMatch = message.match(/prd-[\w-]+/i);
    const productId = productMatch ? productMatch[0].toUpperCase() : undefined;

    return {
      type: 'product',
      confidence: Math.min(productScore / 2, 1.0),
      metadata: {
        productId,
      },
    };
  }

  // 3. 상담원 연결 의도 확인
  const handoffScore = HANDOFF_KEYWORDS.filter(keyword =>
    message.includes(keyword.toLowerCase())
  ).length;

  if (handoffScore > 0) {
    return {
      type: 'handoff',
      confidence: Math.min(handoffScore / 2, 1.0),
    };
  }

  // 4. 기본값: 일반 FAQ
  return {
    type: 'faq',
    confidence: 0.5,
  };
}

/**
 * 배송조회 의도인지 확인 (간단한 헬퍼)
 */
export function isTrackingQuery(userMessage: string): boolean {
  return isTrackingIntent(userMessage);
}

/**
 * 상품문의 의도인지 확인 (간단한 헬퍼)
 */
export function isProductQuery(userMessage: string): boolean {
  const intent = classifyIntent(userMessage);
  return intent.type === 'product' && intent.confidence > 0.3;
}

/**
 * 상담원 연결 의도인지 확인 (간단한 헬퍼)
 */
export function isHandoffQuery(userMessage: string): boolean {
  const intent = classifyIntent(userMessage);
  return intent.type === 'handoff' && intent.confidence > 0.3;
}
