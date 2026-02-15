# 시스템 아키텍처 설계

## 🏗 전체 구조

```
[Next.js 15 프론트]
        ↓
[Node.js API 서버]
        ↓
 ├─ PostgreSQL (운영 데이터)
 ├─ Pinecone (RAG)
 ├─ OpenAI
 └─ Owner DB API (외부 시스템)
```

## 🧠 핵심 원칙

### ❗ Owner DB 데이터 저장 금지

- **회원정보** ❌ 저장 안 함
- **주문정보** ❌ 저장 안 함
- **배송정보** ❌ 저장 안 함

👉 **필요할 때마다 API 호출**

이게 SaaS 확장 설계에 맞는 구조입니다.

---

## 🔄 질문 처리 흐름 (의도 분기)

### 1️⃣ 의도 분기 (Intent Classification)

사용자 질문이 들어오면 먼저 **의도를 파악**합니다:

```
사용자 질문
    ↓
의도 분기 서비스 (intent.service.ts)
    ↓
┌───┴───┬────────┬────────┐
│       │        │        │
배송조회  상품문의  상담원연결  일반FAQ
│       │        │        │
Owner   Owner   Handoff  RAG
API     API     API      (Pinecone + GPT)
```

### 2️⃣ 배송조회 시나리오

```
1. 손님 로그인 → user_id 획득
2. "배송 언제 와요?" 질문
3. 의도 분기: tracking 감지
4. ⚠️ userId 검증 (없으면 로그인 안내)
5. Node 서버가 Owner DB API 호출
   GET /api/orders/member/{user_id}/tracking
6. 여러 주문 처리 전략:
   - 옵션 1: 가장 최근 주문만
   - 옵션 2: 배송 중인 주문만 (기본값)
   - 옵션 3: 전체 주문 리스트
7. 송장번호로 배송조회 API 호출 (필요시)
   GET /api/shipments/tracking/{송장번호}
8. 챗봇이 배송 상태 응답 (GPT 없이 자연스러운 메시지로 포맷팅)
```

**여러 주문 처리 전략:**
- 기본값: 배송 중인 주문만 표시 (`in_progress`)
- 단일 주문: 상세 정보 표시
- 여러 주문: 리스트 형식으로 표시

### 3️⃣ 상품문의 시나리오

```
1. "PRD-0001 상품 재고 있어요?" 질문
2. 의도 분기: product 감지
3. Node 서버가 Owner DB API 호출
   GET /api/products/{productId}
4. 챗봇이 상품 정보 응답
```

### 4️⃣ 일반 FAQ 시나리오

```
1. "반품 어떻게 하나요?" 질문
2. 의도 분기: faq 감지
3. RAG 처리:
   - Pinecone similarity search
   - GPT 답변 생성
4. 답변 반환
```

---

## 🛠 서비스 구조

### `intent.service.ts` - 의도 분기

**역할:**
- 키워드 기반 의도 파악
- 키워드 매칭으로 빠른 분기

**의도 타입:**
- `tracking` - 배송조회
- `product` - 상품문의
- `handoff` - 상담원 연결
- `faq` - 일반 FAQ

### `owner.service.ts` - Owner DB API 클라이언트

**역할:**
- 외부 API 호출
- 한국어 키 → 영어 키 변환
- 에러 처리

**함수:**
- `getProduct(productId)` → `ProductInfo`
- `getMember(memberId)` → `MemberInfo`
- `getMemberOrders(memberId)` → `OrderTrackingInfo[]`
- `getShipmentByTracking(trackingNumber)` → `ShipmentInfo`

### `chat.service.ts` - 채팅 처리 메인 로직

**처리 흐름:**
```typescript
async function handleChatQuery(userMessage: string, userId?: string) {
  // 1. 의도 분기
  const intent = classifyIntent(userMessage, userId);
  
  // 2. 의도별 처리
  switch (intent.type) {
    case 'tracking':
      // ⚠️ 중요: userId 검증 필수
      if (!userId) {
        return { message: "로그인 후 배송조회가 가능합니다." };
      }
      return await handleTracking(intent, userId);
    
    case 'product':
      return await handleProduct(intent.metadata);
    
    case 'handoff':
      return await handleHandoff();
    
    case 'faq':
      return await handleRAG(userMessage);
  }
}
```

**핵심 보안 로직:**
- 배송조회는 반드시 `userId` 검증
- `userId` 없으면 로그인 안내 메시지 반환

---

## 🎯 배송조회 처리 방식 결정

### ✅ 선택: **패턴 기반 의도 분기 + Owner API 직접 호출**

**이유:**
1. **빠른 응답**: GPT 호출 없이 바로 API 결과 반환
2. **비용 절감**: 배송조회는 GPT가 필요 없음
3. **명확한 의도**: 패턴 매칭으로 정확한 분기
4. **구현 단순**: 복잡한 function calling 불필요

**패턴 기반 분기:**
- 단순 키워드만 사용하면 "배송비 얼마야?" 같은 질문도 tracking으로 잡힐 수 있음
- 따라서 **명확한 패턴** 사용:
  - "배송조회", "송장", "택배 어디", "언제 와", "배송 상태" 등
  - 송장번호 패턴 (10자리 이상 숫자)

### ❌ 고려했지만 제외한 방식

1. **GPT Function Calling**
   - 장점: 더 정확한 의도 파악
   - 단점: 모든 질문마다 GPT 호출 → 비용 증가, 응답 지연
   - 결론: 배송조회는 키워드로 충분히 분기 가능

2. **RAG + API 혼합**
   - 장점: 자연스러운 대화
   - 단점: 불필요한 RAG 처리, 복잡도 증가
   - 결론: 배송조회는 구조화된 데이터이므로 직접 API 호출이 적합

---

## 📊 데이터 변환 전략

### Owner DB 응답 (한국어 키)
```json
{
  "주문ID": "ORD-00001",
  "송장번호": "811518691982",
  "택배사": "한진택배",
  "배송상태": "배송완료"
}
```

### 우리 서비스 응답 (영어 키)
```json
{
  "orderId": "ORD-00001",
  "trackingNumber": "811518691982",
  "carrier": "한진택배",
  "status": "배송완료"
}
```

**변환 위치:** `owner.service.ts`에서 변환하여 반환

### 자연스러운 메시지 포맷팅

**중요:** 배송조회 응답은 JSON이 아닌 **자연스러운 텍스트 메시지**로 변환

```typescript
// ❌ 나쁜 예: JSON 그대로 반환
return { message: JSON.stringify(shipment) };

// ✅ 좋은 예: 자연스러운 메시지
return {
  message: `📦 배송 상태: 배송완료
택배사: 한진택배
송장번호: 811518691982
배송 추적: https://...`
};
```

**포맷팅 함수:** `owner.service.ts`의 `formatTrackingResponse()`, `formatMultipleTrackingResponse()`

---

## 🚀 향후 개선 가능성

### Phase 2: GPT 기반 의도 분기 (선택적)

나중에 필요하면 GPT로 의도 분기를 더 정교하게 할 수 있습니다:

```typescript
// 향후 개선 예시
async function classifyIntentWithGPT(userMessage: string) {
  const response = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{
      role: "system",
      content: "사용자 질문의 의도를 분류하세요: tracking, product, handoff, faq"
    }, {
      role: "user",
      content: userMessage
    }]
  });
  
  return response.choices[0].message.content;
}
```

하지만 **MVP에서는 키워드 기반으로 충분**합니다.

---

## ✅ 결론

1. ✅ **키워드 기반 의도 분기** 사용
2. ✅ **Owner API 직접 호출** (GPT 없이)
3. ✅ **한국어 → 영어 키 변환** (owner.service.ts)
4. ✅ **RAG는 일반 FAQ만 처리**

이 구조로 진행합니다! 🚀
