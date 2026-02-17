/**
 * 의도 분기 서비스 (GPT 기반)
 * 사용자 질문의 의도를 GPT로 파악하여 적절한 처리 경로로 분기
 * 
 * 처리 경로:
 * 1. tracking → 배송조회 (Owner API 호출)
 * 2. product → 상품문의 (Owner API 호출)
 * 3. handoff → 상담원 연결 (Handoff 처리)
 * 4. faq → 일반 FAQ (RAG 처리)
 * 5. out_of_scope → 범위 밖 질문 (안내 메시지)
 */

import { getOpenAIClient } from '../config/openai.js';

export type IntentType = 
  | 'greeting_start'  // 시작 인사말
  | 'greeting_end'    // 마무리 인사말
  | 'tracking'        // 배송조회
  | 'product'         // 상품문의
  | 'handoff'         // 상담원 연결
  | 'faq'             // 일반 FAQ
  | 'out_of_scope';   // 범위 밖 질문

export interface IntentResult {
  type: IntentType;
  confidence: number;
  reason?: string; // 분류 이유
  metadata?: {
    trackingNumber?: string;
    productId?: string;
    productName?: string; // 상품명 추가
    memberId?: string;
  };
}

/**
 * GPT 기반 의도 분류
 * 
 * @param userMessage 사용자 메시지
 * @param userId 로그인한 사용자 ID (선택)
 * @returns IntentResult
 */
export async function classifyIntent(
  userMessage: string,
  userId?: string
): Promise<IntentResult> {
  try {
    const openai = getOpenAIClient();
    
    const systemPrompt = `당신은 쇼핑몰 CS 챗봇의 의도 분류 시스템입니다.

사용자 메시지를 아래 7가지 중 하나로 분류해주세요:

1. **greeting_start** (시작 인사말)
   - 대화 시작 인사: "안녕", "안녕하세요", "ㅎㅇ", "하이"
   - 처음 만날 때의 인사

2. **greeting_end** (마무리 인사말)
   - 대화 마무리 인사: "고마워", "감사합니다", "잘 됐어", "해결됐어", "수고하세요"
   - 도움을 받은 후 감사 표현

3. **tracking** (배송조회)
   - 배송 상태 확인, 주문 현황 조회, 송장번호 조회
   - 예: "배송 어디갔어요", "주문 어떻게 됐나요", "USR-0001", "1234567890123"
   - ⚠️ "배송비 얼마예요"는 tracking이 아님 (faq)

4. **product** (상품문의)
   - 상품 정보, 재고, 가격, 리뷰, 사이즈, 색상 문의
   - 예: "이 상품 재고 있어요?", "가격 알려줘", "PRD-0001 정보", "슬림핏 청바지"
   - ⚠️ 상품 ID(PRD-xxxx)가 있으면 metadata.productId에 추출
   - ⚠️ 상품명 텍스트면 metadata.productName에 추출 (예: "슬림핏 청바지")

5. **handoff** (상담원 연결)
   - 명시적인 상담원 연결 요청
   - 예: "상담원 연결해줘", "담당자 연결", "직원 연결"

6. **faq** (일반 문의)
   - 반품, 교환, 회원가입, 포인트, 정책 등 일반적인 FAQ
   - 예: "반품 어떻게 하나요", "배송비 얼마예요", "회원가입 방법"
   - ⚠️ "회원 ID 확인 방법", "배송조회 방법", "회원 ID 어디서 확인해" 같은 서비스 이용법은 반드시 faq로 분류
   - ⚠️ 쇼핑몰 서비스 이용 방법에 관한 질문은 모두 faq로 분류
   - 애매하면 faq로 분류 (out_of_scope 최소화)

7. **out_of_scope** (범위 밖)
   - 쇼핑몰과 완전 무관한 질문: 날씨, 주식, 요리, 일반 지식 등
   - 개인 추천 요청: "물품 추천해줘", "이거 살까?"
   - 타 쇼핑몰 비교: "다른 쇼핑몰은요"
   - ⚠️ 서비스 이용법은 out_of_scope가 아님 (faq로 분류)
   - ⚠️ out_of_scope는 쇼핑몰과 완전 무관한 것만 분류

JSON 형식으로만 응답:
{
  "intent": "faq",
  "confidence": 0.95,
  "reason": "반품 관련 질문"
}

추가 정보 추출:
- trackingNumber: 10자리 이상 숫자 (송장번호)
- productId: PRD-로 시작하는 ID
- memberId: MEM-로 시작하는 ID 또는 userId`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage }
      ],
      response_format: { type: 'json_object' },
      temperature: 0.3, // 낮은 temperature로 일관성 있는 분류
      max_tokens: 200,
    });

    const content = completion.choices[0].message.content;
    if (!content) {
      throw new Error('GPT 응답이 비어있습니다.');
    }

    const result = JSON.parse(content);
    
    // 메타데이터 추출 (송장번호, 상품ID, 회원ID)
    const metadata: IntentResult['metadata'] = {};
    
    // 송장번호 추출 (10자리 이상 숫자)
    const trackingNumberMatch = userMessage.match(/\d{10,}/);
    if (trackingNumberMatch) {
      metadata.trackingNumber = trackingNumberMatch[0];
    }
    
    // 상품ID 추출 (PRD-로 시작)
    const productIdMatch = userMessage.match(/prd-[\w-]+/i);
    if (productIdMatch) {
      metadata.productId = productIdMatch[0].toUpperCase();
    } else {
      // 상품명 추출 (상품 관련 키워드가 있고 PRD- 패턴이 없으면 상품명으로 간주)
      const productKeywords = ['상품', '제품', '물건', '재고', '가격', '사이즈', '색상', '리뷰'];
      const hasProductKeyword = productKeywords.some(k => userMessage.includes(k));
      if (hasProductKeyword && result.intent === 'product') {
        // 상품명 추출 (따옴표나 특정 패턴 제거 후 텍스트 추출)
        const productNameMatch = userMessage.match(/["']([^"']+)["']|([가-힣\s]+(?:청바지|티셔츠|신발|가방|지갑|시계|옷|상품))/i);
        if (productNameMatch) {
          metadata.productName = productNameMatch[1] || productNameMatch[2];
        }
      }
    }
    
    // 회원ID 추출 (USR-로 시작 또는 userId)
    const memberIdMatch = userMessage.match(/usr-[\w-]+/i);
    if (memberIdMatch) {
      metadata.memberId = memberIdMatch[0].toUpperCase();
    } else if (userId) {
      metadata.memberId = userId;
    }
    
    // 회원ID만 입력된 경우 (이전 배송조회 요청의 연속)
    if (result.intent === 'faq' && memberIdMatch && !trackingNumberMatch && !productIdMatch) {
      // 회원ID만 있으면 배송조회 가능성 높음
      return {
        type: 'tracking',
        confidence: 0.8,
        reason: '회원 ID 입력 감지',
        metadata: {
          memberId: memberIdMatch[0].toUpperCase(),
        },
      };
    }

    return {
      type: result.intent as IntentType,
      confidence: result.confidence || 0.8,
      reason: result.reason,
      metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
    };
    
  } catch (error: any) {
    console.error('[Intent] GPT 분류 실패, 키워드 기반 폴백:', error.message);
    
    // GPT 실패 시 키워드 기반 폴백
    return fallbackKeywordClassification(userMessage, userId);
  }
}

/**
 * 키워드 기반 폴백 분류 (GPT 실패 시)
 */
function fallbackKeywordClassification(
  userMessage: string,
  userId?: string
): IntentResult {
  const message = userMessage.toLowerCase().trim();
  
  // 시작 인사말
  const startGreetingPatterns = ['안녕', '안녕하세요', '하이', 'hi', 'hello', '헬로', '반가워', '좋은하루'];
  if (startGreetingPatterns.some(p => message.includes(p))) {
    return { type: 'greeting_start', confidence: 0.8 };
  }
  
  // 마무리 인사말
  const endGreetingPatterns = ['고마워', '감사', '감사합니다', '잘 됐', '해결됐', '수고', '수고하세요', '고맙', '고맙습니다'];
  if (endGreetingPatterns.some(p => message.includes(p))) {
    return { type: 'greeting_end', confidence: 0.8 };
  }
  
  // 송장번호 패턴 (10자리 이상 숫자)
  const trackingNumberMatch = message.match(/\d{10,}/);
  if (trackingNumberMatch) {
    return {
      type: 'tracking',
      confidence: 0.9,
      reason: '송장번호 패턴 감지',
      metadata: {
        trackingNumber: trackingNumberMatch[0],
        memberId: userId,
      },
    };
  }
  
  // 회원 ID 패턴 (USR-로 시작)
  const memberIdMatch = message.match(/usr-[\w-]+/i);
  if (memberIdMatch) {
    return {
      type: 'tracking',
      confidence: 0.8,
      reason: '회원 ID 패턴 감지',
      metadata: {
        memberId: memberIdMatch[0].toUpperCase(),
      },
    };
  }
  
  // 배송 관련 키워드
  const trackingKeywords = ['배송조회', '배송 상태', '주문조회', '택배 어디', '도착'];
  if (trackingKeywords.some(k => message.includes(k))) {
    return {
      type: 'tracking',
      confidence: 0.7,
      reason: '배송 관련 키워드',
      metadata: { memberId: userId },
    };
  }
  
  // 상담원 연결 키워드
  const handoffKeywords = ['상담원', '직원', '담당자', '연결'];
  if (handoffKeywords.some(k => message.includes(k))) {
    return {
      type: 'handoff',
      confidence: 0.7,
      reason: '상담원 연결 키워드',
    };
  }
  
  // 기본값: FAQ
  return {
    type: 'faq',
    confidence: 0.5,
    reason: '기본 분류',
  };
}

/**
 * 배송조회 의도인지 확인 (간단한 헬퍼)
 */
export function isTrackingQuery(userMessage: string): boolean {
  // 비동기 함수이므로 동기 버전은 키워드 기반으로만 확인
  const message = userMessage.toLowerCase();
  return message.includes('배송') || message.includes('주문') || message.includes('택배') || /\d{10,}/.test(userMessage);
}

/**
 * 상품문의 의도인지 확인 (간단한 헬퍼)
 */
export function isProductQuery(userMessage: string): boolean {
  const message = userMessage.toLowerCase();
  return message.includes('상품') || message.includes('제품') || message.includes('재고') || /prd-/i.test(userMessage);
}

/**
 * 상담원 연결 의도인지 확인 (간단한 헬퍼)
 */
export function isHandoffQuery(userMessage: string): boolean {
  const message = userMessage.toLowerCase();
  return message.includes('상담원') || message.includes('직원') || message.includes('연결');
}
