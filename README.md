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
- 루트 `/` 접속 시 `/admin/dashboard`로 리다이렉트됩니다.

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

| 경로 | 페이지 | 설명 |
|------|--------|------|
| `/` | → `/admin/dashboard` 리다이렉트 | 루트 접속 시 대시보드로 이동 |
| `/admin/dashboard` | 대시보드 | KPI, 차트, 통계 현황 |
| `/admin/leads` | 리드 목록 | 고객 문의 목록 (conversations) |
| `/admin/leads/[id]` | 리드 상세 | 대화 세션 상세 및 메시지 |
| `/admin/documents` | 문서 업데이트 관리 | FAQ/공지사항 관리 |
| `/admin/realtime` | 데이터 실시간 현황 | 실시간 메트릭 |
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

### 4️⃣ 배송조회 (로그인 기반)
```
1. 손님 로그인 → user_id 획득
2. user_id로 사장님 DB API 호출 → 주문/송장번호 조회
   GET /api/orders/member/{user_id}/tracking
3. 송장번호로 배송조회 API 호출
   GET /api/shipments/tracking/{송장번호}
4. 챗봇이 배송 상태 응답
```

**API 클라이언트**: `server/src/services/owner-api.service.ts` 사용  
**API 명세서**: [`docs/OWNER_API.md`](../docs/OWNER_API.md)

---

## 📚 문서

- **개발 계획**: [`PROJECT_PLAN.md`](./PROJECT_PLAN.md) - Node.js 기준 최종 개발 계획
- **ERD 문서**: [`docs/ERD.md`](./docs/ERD.md) - 데이터베이스 구조 상세 설명
- **스키마 SQL**: [`docs/schema.sql`](./docs/schema.sql) - 테이블 생성 스크립트
- **서버 가이드**: [`server/README.md`](./server/README.md) - 백엔드 서버 개발 가이드
- **더미 데이터**: `쇼핑몰_CS챗봇_더미데이터.xlsx` (엑셀 파일)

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

## 📚 문서

- **개발 계획**: [`PROJECT_PLAN.md`](./PROJECT_PLAN.md) - Node.js 기준 최종 개발 계획 (MVP 필수 사항 포함)
- **ERD 문서**: [`docs/ERD.md`](./docs/ERD.md) - 데이터베이스 구조 상세 설명
- **스키마 SQL**: [`docs/schema.sql`](./docs/schema.sql) - 테이블 생성 스크립트
- **서버 가이드**: [`server/README.md`](./server/README.md) - 백엔드 서버 개발 가이드
- **더미 데이터**: `쇼핑몰_CS챗봇_더미데이터.xlsx` (엑셀 파일)

---

## 스크립트

| 명령 | 설명 |
|------|------|
| `npm run dev` | 개발 서버 |
| `npm run build` | 프로덕션 빌드 |
| `npm run start` | 프로덕션 서버 |
| `npm run lint` | ESLint |
