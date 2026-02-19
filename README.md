# CS 챗봇 대시보드 프로토타입

## 🎯 프로젝트 목표

**RAG 기반 CS 챗봇 + 운영 대시보드 시스템 (MVP)**

- 고객은 챗봇으로 문의
- 챗봇은 FAQ 기반으로 자동 응답 (RAG)
- 필요 시 상담원 이관
- 모든 데이터는 PostgreSQL에 저장
- 관리자는 대시보드에서 현황 확인

팀원이 각 기능을 나눠 구현할 수 있도록 **더미 데이터와 하드코딩을 제거한** 클린 베이스 프로젝트입니다.

---

## 📋 프로젝트 개요

이 프로젝트는 **Next.js 15 기반의 Admin Dashboard 프로토타입**에서 시작하여, **CS 챗봇 시스템**으로 확장되었습니다.

**기존 구조:**
- Next.js 15 (App Router) + TypeScript
- 어드민 대시보드 UI (사이드바 + 본문 레이아웃)
- 리드 관리, 문서 관리, 실시간 현황 페이지

**추가된 내용:**
- PostgreSQL 데이터베이스 (Docker)
- RAG 기반 챗봇 시스템 구조
- 더미 데이터 (엑셀 파일 기반)

---

## 🛠️ 기술 스택

### 프론트엔드
- **Next.js 15** (App Router)
- **React 18**, **TypeScript**
- **Tailwind CSS**, **Radix UI**, **Framer Motion**, **Recharts**, **Sonner**

### 백엔드
- **Node.js** 또는 **Python** (각자 선택)
- **PostgreSQL 15+** (일반 DB)
- **Pinecone** (벡터 DB)
- **OpenAI** (임베딩: text-embedding-3-small, LLM: GPT-4)

---

## 🚀 시작하기

### 1. 의존성 설치

```bash
npm install
```

### 2. PostgreSQL 설정 (Docker)

```bash
# Docker로 PostgreSQL 실행
docker run -d \
  --name cs-chatbot-db \
  -e POSTGRES_PASSWORD=postgres123 \
  -e POSTGRES_DB=mydb \
  -p 5432:5432 \
  postgres:16

# 데이터베이스 생성
docker exec -it cs-chatbot-db psql -U postgres -c "CREATE DATABASE cs_chatbot;"

# 스키마 생성
python scripts/create_schema.py

# 더미 데이터 삽입
python scripts/import_excel_to_db.py
```

**Docker 명령어:**
- 컨테이너 시작: `docker start cs-chatbot-db`
- 컨테이너 중지: `docker stop cs-chatbot-db`
- PostgreSQL 접속: `docker exec -it cs-chatbot-db psql -U postgres -d cs_chatbot`

### 3. 환경 변수 설정

`.env.local` 파일 생성:

```env
# API
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001

# PostgreSQL
DATABASE_URL=postgresql://postgres:postgres123@localhost:5432/cs_chatbot

# OpenAI
OPENAI_API_KEY=your_api_key_here

# Pinecone
PINECONE_API_KEY=your_api_key_here
PINECONE_INDEX_NAME=cs-chatbot

# 사장님 DB API (외부 시스템)
OWNER_API_BASE_URL=http://3.39.239.142:3000
```

### 4. 개발 서버 실행

```bash
npm run dev
```

- 접속: **http://127.0.0.1:3000** (또는 http://localhost:3000)
- 루트 `/` 접속 시 `/chat` (손님용 챗봇)으로 리다이렉트됩니다.
- 관리자 대시보드: `/admin/dashboard`

**참고:** `npm run dev`는 `--hostname 127.0.0.1`로 실행됩니다.

---

## 프로젝트 구조

```
src/
├── app/                      # Next.js App Router
│   ├── layout.tsx, page.tsx, globals.css, providers.tsx
│   └── admin/
│       ├── layout.tsx
│       ├── dashboard/
│       ├── leads/             # 리드 목록 · 리드 상세 [id]
│       ├── documents/
│       ├── realtime/
│       └── settings/
│
├── admin/components/          # 어드민 전용 컴포넌트
│   ├── layout/               # AdminLayout, Sidebar
│   ├── dashboard/
│   └── leads/
│
├── components/                # 전역 공통 UI (ChatWidget, chat/, ui/)
├── types/                     # chat.ts, admin.ts
├── lib/                       # api.ts, utils.ts
├── hooks/                     # useApi.ts 등
└── features/                  # 팀원별 기능 (구현 시 활용)
```

---

## 🗺️ 라우트

### 손님용 페이지
| 경로 | 페이지 | 설명 |
|------|--------|------|
| `/` | → `/chat` 리다이렉트 | 루트 접속 시 챗봇으로 이동 |
| `/chat` | 고객 지원 챗봇 | FAQ 답변, 배송조회, 상담원 연결 |

### 관리자 페이지
| 경로 | 페이지 | 설명 |
|------|--------|------|
| `/admin/dashboard` | 대시보드 | KPI, 차트, 통계 현황 |
| `/admin/leads` | 리드 목록 | 이관 티켓 목록 (handoff_tickets) |
| `/admin/leads/[id]` | 리드 상세 | 티켓 상세 및 대화 기록 |
| `/admin/documents` | 문서 관리 | FAQ/공지사항 관리 (CRUD) |
| `/admin/realtime` | 데이터 실시간 현황 | 실시간 메트릭 (5초 Polling) |
| `/admin/settings` | 설정 | 시스템 설정 |

**참고:** 어드민 페이지는 모두 **사이드바 + 본문** 레이아웃을 공유합니다.

---

## 🧱 전체 시스템 구조 (3계층)

### ① 프론트엔드 (Next.js 15)
- **ChatWidget** - 고객용 채팅 위젯
- **Admin Dashboard** - 관리자용 대시보드
  - 실시간 현황 / KPI / 리드 상세
  - 문서 관리 (FAQ 업데이트)

### ② 우리 서비스 서버 (Node.js 또는 Python)
**👉 우리가 실제로 구현해야 하는 핵심 영역**

**역할:**
- 채팅 API
- RAG 처리
- DB 저장
- 이관 티켓 생성
- 대시보드 집계 API

### ③ 데이터 레이어

#### 1️⃣ PostgreSQL (운영 DB) - 프로젝트 중심
**저장 대상:**
- `stores` - 업체 정보
- `channels` - 채널 정보
- `staff_users` - 상담원 정보
- `conversations` - 대화 세션
- `messages` - 메시지
- `documents` - FAQ/공지사항
- `retrieval_logs` - RAG 검색 로그
- `handoff_tickets` - 상담 이관 티켓

**ERD 문서**: [`docs/ERD.md`](./docs/ERD.md) 참고  
**스키마**: [`docs/schema.sql`](./docs/schema.sql) 참고

#### 2️⃣ Pinecone (벡터 DB) - RAG 검색 전용
**저장 대상:**
- `documents`의 청크 임베딩
- `chunk_id`
- `metadata`

#### 3️⃣ 사장님 DB (외부 시스템)
**데이터:**
- 회원정보
- 주문정보
- 배송정보

**특징:** 직접 저장 ❌, API 호출만

---

## 🔄 핵심 플로우

### 1️⃣ RAG 응답 흐름
```
1. 사용자 질문 수신
2. Pinecone에서 유사 FAQ 검색
3. OpenAI GPT로 답변 생성
4. messages 저장
5. retrieval_logs 저장
```

### 2️⃣ 상담원 이관 흐름
```
1. handoff 요청 감지
2. handoff_tickets 생성
3. conversations.status = 'handoff'
4. 대시보드에서 pending 목록 노출
```

### 3️⃣ 대시보드 집계 흐름
```
conversations + messages + handoff_tickets + retrieval_logs
  → SQL 집계
  → API 반환
  → Recharts로 시각화
```

### 4️⃣ 배송조회 (회원 ID 입력 방식 - MVP)
```
1. 사용자: "배송조회" 입력
2. 챗봇: "회원 ID를 입력해주세요" 응답
3. 사용자: "MEM-0001" 입력
4. 챗봇: 회원 ID로 주문 조회
   → GET /api/orders/member/{member_id}/tracking
5. 챗봇: 배송 상태 응답
```

**또는 송장번호 직접 입력:**
- 사용자가 송장번호(10자리 이상 숫자)를 입력하면 바로 조회

**API 클라이언트**: `server/src/services/owner.service.ts` 사용  
**API 명세서**: [`docs/OWNER_API.md`](./docs/OWNER_API.md)  
**Mock 데이터**: Excel → JSON 변환 (`scripts/convert_excel_to_json.py`)

---

## 📚 문서

- **프로젝트 완료 체크리스트**: [`PROJECT_COMPLETION.md`](./PROJECT_COMPLETION.md) - 완료된 기능 및 통계
- **개선 사항**: [`IMPROVEMENTS.md`](./IMPROVEMENTS.md) - 향후 개선 사항 체크리스트
- **ERD 문서**: [`docs/ERD.md`](./docs/ERD.md) - 데이터베이스 구조 상세 설명
- **아키텍처 문서**: [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) - 시스템 아키텍처 설계
- **스키마 SQL**: [`docs/schema.sql`](./docs/schema.sql) - 테이블 생성 스크립트
- **Owner API 명세서**: [`docs/OWNER_API.md`](./docs/OWNER_API.md) - 외부 API 명세서
- **서버 가이드**: [`server/README.md`](./server/README.md) - 백엔드 서버 개발 가이드

---

## 🧠 MVP 범위 (이번 주 목표)

### ✅ 반드시 구현
- **채팅 API** (RAG 기반)
- **대화 저장** (`messages` 테이블)
- **retrieval_logs 저장** (RAG 검색 결과 로그)
- **상담원 이관 로직** (`handoff_tickets` 생성)
- **대시보드 KPI 집계 API** (SQL 집계 쿼리)

### 📝 구현 가이드
- **채팅 위젯:** 전역에 플로팅으로 노출됩니다. 코드는 `src/components/ChatWidget.tsx`, `src/components/chat/` 참고.
- **공통 레이아웃:** `src/admin/components/layout/AdminLayout.tsx`. 사이드바 메뉴는 `Sidebar.tsx`의 `menuItems`에서 수정 가능합니다.
- **타입·API:** `src/types/`, `src/lib/api.ts`, `src/hooks/useApi.ts`에 공통 정의가 있습니다. 필요에 따라 확장해서 사용하면 됩니다.

---


---

## 스크립트

| 명령 | 설명 |
|------|------|
| `npm run dev` | 개발 서버 (프론트엔드) |
| `npm run build` | 프로덕션 빌드 |
| `npm run start` | 프로덕션 서버 |
| `npm run lint` | ESLint |

### 백엔드 서버 스크립트

```bash
cd server
npm run dev      # 개발 서버 실행
npm run embed    # 문서 임베딩 (Pinecone 업로드)
npm run build    # TypeScript 빌드
npm start        # 프로덕션 서버 실행
```

---

1. LLM(오픈AI)을 어떻게 썼는지
역할 1: 의도 분류 (Intent Classification)
사용 모델: gpt-4o-mini
위치: intent.service.ts의 classifyIntent
하는 일:
사용자의 한글 질문을 받아서 7가지 intent 중 하나로 분류
greeting_start, greeting_end, tracking, product, handoff, faq, out_of_scope
JSON 형식으로만 응답하도록 response_format: json_object 지정
추가로 메타데이터 추출:
송장번호(trackingNumber), 상품ID(productId), 회원ID(memberId) 등
특징:
temperature를 낮게(0.3) 설정해서 일관된 분류가 나오게 함
GPT 호출 실패 시에는 키워드 기반 폴백 로직으로 최소한의 동작 보장
역할 2: FAQ 답변 생성 (RAG의 Generation 단계)
사용 모델: gpt-4o-mini
위치: rag.service.ts의 handleRAG
하는 일:
Pinecone에서 찾아온 관련 FAQ 텍스트를 컨텍스트로 붙이고,
시스템 프롬프트 + 대화 히스토리 + 사용자 질문을 함께 넣어 답변 생성
프롬프트 설계:
항상 한국어, 존댓말, 3문장 내외로 답하도록 규칙 정의
답변 가능한 범위(배송, 반품/교환, 회원/포인트, 상품문의)와
답변 불가 범위(타 쇼핑몰 비교, 일반 지식 등)를 명확히 지정
특징:
최근 5개 메시지만 히스토리로 포함해서 맥락 유지 + 토큰 절약
RAG 실패/오류 시 사용자 친화적인 오류 메시지로 응답
역할 3: 임베딩 생성 (Embedding)
사용 모델: text-embedding-3-small
위치:
문서 임베딩: embed-documents.ts
질문 임베딩: rag.service.ts의 handleRAG
하는 일:
FAQ 문서(제목 + 내용)를 1536차원 벡터로 변환
사용자 질문도 같은 모델로 임베딩해서 Pinecone에서 유사도 검색에 사용
2. 전체 구조를 어떻게 짰는지 (아키텍처 관점)
레이어 구조
프론트엔드 (Next.js)
ChatWidget.tsx, ChatMessage.tsx로 채팅 UI
/api/chat/query로 백엔드와 통신
백엔드 (Express + TypeScript)
routes/:
chat.routes.ts: 채팅 API (입력 검증, 대화 히스토리 로딩, 응답 포맷팅)
handoff.routes.ts, conversations.routes.ts 등
services/:
chat.service.ts: 메인 오케스트레이션 레이어
의도 분류 호출 → intent에 따라 RAG/Owner API/Handoff 분기
rag.service.ts: RAG 전체 플로우 (임베딩 → 검색 → 생성 → 저장)
intent.service.ts: LLM 기반 의도 분류 + 폴백
owner.service.ts: 외부 Owner API 호출 (배송, 상품 정보)
handoff.service.ts: 상담 이관 티켓 생성/조회/업데이트
conversation.service.ts: inquiry_type 업데이트 등 세션 관리
데이터 계층
PostgreSQL: 운영 데이터
Pinecone: FAQ 문서 벡터
OpenAI: LLM + Embedding
흐름 한 줄 요약
> 프론트엔드 → POST /api/chat/query → chat.routes.ts에서 검증 + 히스토리 로딩 → handleChatQuery에서 의도 분류 → intent별로 RAG/Owner API/Handoff로 분기 → DB 저장 → 응답 반환
3. 데이터를 어떻게 썼는지
1) PostgreSQL (운영 데이터)
주요 테이블:
conversations: 대화 세션 (started_at, ended_at, inquiry_type 등)
messages: 사용자/봇 메시지 (conversation_id, role, content, created_at)
documents: FAQ/공지사항 문서 (RAG용 원본 텍스트)
retrieval_logs: 어떤 문서를 RAG에서 참조했는지 기록
handoff_tickets: 상담 이관 티켓 (contact_info, inquiry, status 등)
사용 방식:
메시지 저장: 모든 사용자/봇 메시지를 messages에 저장해서 타임라인 복원 가능
문의 유형 통계: conversations.inquiry_type를 업데이트해서 대시보드에서 통계 집계
RAG 로그: 어떤 문서를 근거로 답변했는지 retrieval_logs에 JSON으로 저장 (추후 품질 분석용)
2) Pinecone (벡터 DB)
저장 데이터:
FAQ 문서의 벡터 + 메타데이터
document_id, store_id, title, full_text 등
사용 방식:
질문 임베딩과 코사인 유사도 기반으로 Top-K 문서 검색
store_id 필터를 걸어서 다수 스토어로 확장 가능하도록 설계
3) OpenAI (LLM + Embedding)
임베딩:
text-embedding-3-small 사용
문서 및 질문을 같은 공간에 올려서 검색
생성:
gpt-4o-mini로 의도 분류 + RAG 답변 생성
시스템 프롬프트/온도/토큰 제한 등으로 응답 품질과 비용 균형 조정
