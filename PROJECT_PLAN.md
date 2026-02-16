# 프로젝트 개발 계획 (Node.js 기준 최종 버전)

## 🎯 프로젝트 정의

**RAG 기반 CS 챗봇 + 운영 대시보드 (MVP → SaaS 확장 가능 구조)**

---

## 🧱 전체 시스템 구조

```
[Next.js 15 프론트]
        ↓
[Node.js API 서버]
        ↓
[PostgreSQL] + [Pinecone]
        ↓
[OpenAI]
```

---

## 📊 데이터 구조 (3계층)

### 1️⃣ 사장님 DB (외부 API, 저장 ❌)
- 회원정보
- 주문정보
- 배송정보
- **→ 우리는 저장 안 함**

**API 서버**: `http://3.39.239.142:3000`  
**API 명세서**: [`docs/OWNER_API.md`](../docs/OWNER_API.md)  
**주요 엔드포인트:**
- `GET /api/products/:productId` - 상품 정보 조회
- `GET /api/members/:memberId` - 회원 정보 조회
- `GET /api/orders/member/:memberId/tracking` - 회원 주문 및 송장번호 조회
- `GET /api/shipments/tracking/:trackingNumber` - 배송정보 조회
- **→ 나중에 API mock 처리**

### 2️⃣ 우리 서비스 DB (PostgreSQL) ⭐ 핵심
**운영 데이터 저장:**
- `stores` - 업체 정보
- `channels` - 채널 정보
- `staff_users` - 상담원 정보
- `conversations` - 대화 세션
- `messages` - 메시지
- `documents` - FAQ/공지사항
- `retrieval_logs` - RAG 검색 로그
- `handoff_tickets` - 상담 이관 티켓

**→ 지금 Docker로 이미 구축 완료**

### 3️⃣ 벡터 DB (Pinecone)
**저장:**
- FAQ 청크 임베딩
- metadata 포함
  ```json
  {
    "store_id": 1,
    "document_id": 3,
    "type": "faq"
  }
  ```

**👉 SaaS 확장 고려해서 metadata 필터 방식 사용**  
**👉 index는 하나만 사용**

---

## 🛠 기술 스택 (확정)

### 프론트엔드
- Next.js 15
- TypeScript

### 백엔드
- **Node.js + Express**
- `pg` (PostgreSQL)
- `@pinecone-database/pinecone`
- `openai`
- `dotenv`

### DB
- PostgreSQL 16 (Docker)
- Pinecone

### LLM
- **Embedding**: `text-embedding-3-small`
- **Generation**: `gpt-4o-mini` (비용 안정)

---

## 📁 권장 프로젝트 구조 (Node 기준)

```
dashboard_prototype-main/
├── server/                    # 백엔드 서버
│   ├── src/
│   │   ├── routes/           # API 라우트
│   │   │   ├── dashboard.routes.ts
│   │   │   ├── chat.routes.ts
│   │   │   ├── handoff.routes.ts
│   │   │   └── conversations.routes.ts
│   │   │
│   │   ├── services/         # 비즈니스 로직
│   │   │   ├── dashboard.service.ts
│   │   │   ├── chat.service.ts       # 채팅 메인 로직 (의도 분기)
│   │   │   ├── intent.service.ts     # 의도 분기 서비스 ⭐
│   │   │   ├── rag.service.ts
│   │   │   ├── handoff.service.ts
│   │   │   └── owner.service.ts      # 사장님 DB API 클라이언트 (한국어→영어 변환)
│   │   │
│   │   ├── db/              # 데이터베이스
│   │   │   ├── pool.ts      # PostgreSQL 연결 풀
│   │   │   └── queries/     # SQL 쿼리
│   │   │
│   │   ├── config/          # 설정
│   │   │   ├── env.ts       # 환경 변수
│   │   │   ├── pinecone.ts  # Pinecone 설정
│   │   │   └── openai.ts    # OpenAI 설정
│   │   │
│   │   ├── types/           # TypeScript 타입
│   │   │   └── index.ts
│   │   │
│   │   ├── utils/           # 유틸리티
│   │   │   └── logger.ts
│   │   │
│   │   ├── app.ts           # Express 앱 설정
│   │   └── server.ts        # 서버 시작
│   │
│   ├── package.json
│   ├── tsconfig.json
│   └── .env
│
└── src/                      # Next.js 프론트엔드 (기존)
```

---

## 🔄 핵심 기능 흐름

### 1️⃣ 대시보드 API (빠른 성과)

**엔드포인트:**
- `GET /api/dashboard/stats` - 전체 통계
- `GET /api/dashboard/channels` - 채널별 통계
- `GET /api/dashboard/inquiry-types` - 문의 유형별 통계
- `GET /api/dashboard/pending-tickets` - 이관 대기 티켓

**처리:**
- PostgreSQL 집계 쿼리
- 프론트 Recharts 연동

### 2️⃣ 채팅 기본 API

**엔드포인트:**
- `POST /api/conversations` - 새 대화 세션 생성
- `POST /api/conversations/:id/messages` - 메시지 저장
- `GET /api/conversations/:id/messages` - 메시지 조회

**처리:**
- 메시지 저장
- 세션 생성

### 3️⃣ 채팅 질문 처리 API (핵심)

**엔드포인트:**
- `POST /api/chat/query` - 사용자 질문 처리

**처리 흐름 (의도 분기):**
```
1. 사용자 질문 수신
2. 의도 분기 (intent.service.ts)
   ├─ 배송조회 → Owner API 호출 → 바로 응답
   ├─ 상품문의 → Owner API 호출 → 바로 응답
   ├─ 상담원 연결 → Handoff 처리
   └─ 일반 FAQ → RAG 처리
      ├─ Pinecone similarity search (metadata 필터: store_id)
      ├─ top 3 문서 가져오기
      ├─ GPT prompt 구성
      ├─ 답변 생성
      ├─ messages 저장
      └─ retrieval_logs 저장
```

**의도 분기 방식:**
- 키워드 기반 분기 (빠르고 비용 효율적)
- 배송조회는 GPT 없이 Owner API 직접 호출

### 4️⃣ 상담원 이관

**엔드포인트:**
- `POST /api/handoff` - 이관 요청 생성
- `GET /api/handoff/pending` - 대기 중인 티켓 목록
- `PATCH /api/handoff/:id` - 티켓 상태 업데이트

**처리:**
- `handoff_tickets` 생성
- `conversations.status = 'handoff'`

---

## 🧠 RAG 설계 (실제 키 사용 기준)

### Embedding
```typescript
await openai.embeddings.create({
  model: "text-embedding-3-small",
  input: documentChunk
})
```

### Generation
```typescript
await openai.chat.completions.create({
  model: "gpt-4o-mini",
  messages: [
    { role: "system", content: "당신은 CS 챗봇입니다..." },
    { role: "user", content: userQuestion },
    { role: "assistant", content: retrievedContext }
  ]
})
```

### Pinecone Metadata 필터
```typescript
await index.query({
  vector: embedding,
  topK: 3,
  filter: {
    store_id: { $eq: storeId }
  },
  includeMetadata: true
})
```

---

## 🚀 개발 순서 (1주 플랜)

### Day 1: 기본 인프라
- [x] Node 서버 세팅 (Express + TypeScript) ✅
- [x] **에러 핸들링 미들웨어** ⭐ ✅
- [x] **CORS 설정** ⭐ ✅
- [x] DB 연결 (PostgreSQL pool) ✅
- [x] Health API (`GET /api/health`) ✅
- [x] KPI API (`GET /api/dashboard/stats`) ✅
- [x] 프론트 연동 (대시보드 데이터 표시) ✅

### Day 2: 채팅 기본
- [x] `conversations` API (생성, 조회) ✅
- [x] `messages` API (저장, 조회) ✅
- [x] 프론트 채팅 위젯 연동 ✅

### Day 3: RAG 시스템
- [x] Pinecone 연결 및 Index 생성 ✅
- [x] 문서 임베딩 업로드 스크립트 ✅
- [x] RAG API (`POST /api/chat/query`) ✅
- [x] **트랜잭션으로 messages + retrieval_logs 저장** ⭐ ✅

### Day 4: 이관 로직
- [ ] `handoff` API (생성, 조회, 업데이트)
- [ ] 대시보드 이관 티켓 연동
- [ ] 상태 변경 로직

### Day 5: 마무리
- [ ] 리팩토링
- [ ] 시연 준비

---

## ⚠ MVP 필수 구현 사항

### 🟢 1. 에러 핸들링 미들웨어 (필수)
**이유**: 안 하면 디버깅 지옥

```typescript
// middleware/errorHandler.ts
export function errorHandler(err, req, res, next) {
  console.error('Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error'
  });
}
```

### 🟢 2. CORS 설정 (필수)
**이유**: Next(3000) ↔ Node(3001) 통신 때문에 필수

```typescript
import cors from 'cors';
app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true
}));
```

### 🟢 3. Pinecone metadata 필터 설계
**상태**: 이미 잘 잡았음 ✅
- `store_id` 필터 사용
- Index 하나만 사용

### 🟢 4. DB 트랜잭션 (필수)
**이유**: 안 하면 데이터 꼬임

```typescript
// messages + retrieval_logs 저장 시
await pool.query('BEGIN');
try {
  await pool.query('INSERT INTO messages...');
  await pool.query('INSERT INTO retrieval_logs...');
  await pool.query('COMMIT');
} catch (error) {
  await pool.query('ROLLBACK');
  throw error;
}
```

---

## ⚠ 리스크 관리

### 1. Pinecone Index 설정
- **리스크**: Index 생성 및 설정에서 시간 소모 가능
- **대응**: 미리 Index 생성 스크립트 준비

### 2. OpenAI 토큰 비용
- **리스크**: 토큰 사용량 증가로 비용 발생
- **대응**: `gpt-4o-mini` 사용 (비용 효율적)

### 3. conversations.status 흐름
- **리스크**: 상태 변경 로직이 꼬일 수 있음
- **대응**: 상태 변경 검증 로직 추가

---

## ✅ MVP 필수 체크리스트

### 인프라
- [ ] Node.js 서버 기본 구조
- [ ] PostgreSQL 연결
- [ ] **에러 핸들링 미들웨어** ⭐
- [ ] **CORS 설정** ⭐
- [ ] Pinecone 연결
- [ ] OpenAI 연결

### API
- [ ] 대시보드 KPI API
- [ ] 채팅 API
- [ ] RAG API (트랜잭션 처리) ⭐
- [ ] 이관 API

### 프론트엔드
- [ ] 대시보드 데이터 연동
- [ ] 채팅 위젯 연동
- [ ] 이관 티켓 표시

---

## 🎯 결론

- ✅ **Node.js 확정**
- ✅ **Pinecone 실제 사용**
- ✅ **OpenAI 실제 키 사용**
- ✅ **SaaS 확장 고려한 설계**
- ✅ **MVP 구현 우선**

**이 계획으로 진행하세요!** 🚀
