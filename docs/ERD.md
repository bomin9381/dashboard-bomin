# 데이터베이스 ERD (Entity Relationship Diagram)

## 📊 개요

CS 챗봇 시스템의 데이터베이스 구조를 정의합니다.  
**PostgreSQL 15+** 기반으로 설계되었으며, RAG 기반 챗봇 운영을 위한 핵심 데이터를 관리합니다.

---

## 🗂️ 데이터 구조 (3종 세트)

### 1️⃣ 사장님 DB (Owner DB) - 외부 시스템

**역할**: 실제 사업 데이터 (외부 시스템으로 가정)  
**특징**: API로만 조회, 우리가 직접 저장 ❌

**데이터**:
- 회원정보
- 주문정보
- 주문상세
- 배송정보
- 상품정보

```
우리 서비스 → API 호출 → 사장님 DB
              ↓
         실시간 데이터 조회
```

### 2️⃣ 우리 서비스 DB (PostgreSQL) - 이 문서의 주인공

**역할**: 챗봇 운영 데이터  
**특징**: 직접 관리, ERD의 주인공

**데이터**:
- 대화로그 (`conversations`, `messages`)
- 티켓 (`handoff_tickets`)
- 업체정보 (`stores`, `channels`)
- FAQ/공지사항 (`documents`)
- 검색 로그 (`retrieval_logs`)
- 상담원 정보 (`staff_users`)

### 3️⃣ 벡터 DB (Pinecone)

**역할**: RAG 검색용  
**특징**: 문서 임베딩/청킹 저장

**데이터**:
- FAQ 임베딩
- 청크 데이터

---

## 📋 테이블 구조

| 테이블명 | 한글 의미 | 설명 |
| --- | --- | --- |
| `stores` | 업체 | 사장님(쇼핑몰) 단위 |
| `channels` | 채널 | 웹/모바일/카톡 등 유입 경로 |
| `staff_users` | 상담원 | 관리자/상담원 계정 |
| `conversations` | 대화 세션 | 손님 1명과의 상담 단위 |
| `messages` | 메시지 | 실제 채팅 내용 |
| `documents` | 문서 | FAQ/공지 (RAG용) |
| `retrieval_logs` | 검색 로그 | RAG 검색 결과 기록 |
| `handoff_tickets` | 상담 이관 | 사람 개입 케이스 |

---

## 🔗 관계도 (Relationship Diagram)

```
stores (1) ──< channels (N)
stores (1) ──< conversations (N)
stores (1) ──< documents (N)
channels (1) ──< conversations (N)
conversations (1) ──< messages (N)
conversations (1) ──< retrieval_logs (N)
conversations (1) ──< handoff_tickets (N)
staff_users (1) ──< handoff_tickets (N) [assigned_to]
```

---

## 📝 상세 테이블 정의

### 1. stores (업체)

```sql
CREATE TABLE stores (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

**설명**: 쇼핑몰/업체 단위 정보

**필드**:
- `id`: 업체 고유 ID (PK)
- `name`: 업체명
- `created_at`: 생성 일시

---

### 2. channels (채널)

```sql
CREATE TABLE channels (
  id BIGSERIAL PRIMARY KEY,
  store_id BIGINT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  channel_type VARCHAR(50) NOT NULL CHECK (channel_type IN ('web', 'mobile', 'kakao', 'chatbot')),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

**설명**: 고객 유입 경로 (웹/모바일/카카오톡 등)

**필드**:
- `id`: 채널 고유 ID (PK)
- `store_id`: 업체 ID (FK → stores.id)
- `name`: 채널명
- `channel_type`: 채널 유형 (`web`, `mobile`, `kakao`, `chatbot`)
- `created_at`: 생성 일시

---

### 3. staff_users (상담원)

```sql
CREATE TABLE staff_users (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  role VARCHAR(50) NOT NULL CHECK (role IN ('admin', 'agent')),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

**설명**: 관리자/상담원 계정 정보

**필드**:
- `id`: 상담원 고유 ID (PK)
- `name`: 이름
- `email`: 이메일 (UNIQUE)
- `role`: 역할 (`admin`, `agent`)
- `created_at`: 생성 일시

---

### 4. conversations (대화 세션)

```sql
CREATE TABLE conversations (
  id BIGSERIAL PRIMARY KEY,
  store_id BIGINT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  channel_id BIGINT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  user_id VARCHAR(255) NULL,
  status VARCHAR(50) NOT NULL CHECK (status IN ('active', 'closed', 'handoff')) DEFAULT 'active',
  started_at TIMESTAMP NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMP NULL,
  inquiry_type VARCHAR(100) NULL,
  satisfaction_score INTEGER NULL CHECK (satisfaction_score BETWEEN 1 AND 5),
  resolved BOOLEAN NULL
);
```

**설명**: 고객과의 대화 세션 (1명의 고객 = 1개 세션)

**필드**:
- `id`: 대화 세션 고유 ID (PK)
- `store_id`: 업체 ID (FK → stores.id)
- `channel_id`: 채널 ID (FK → channels.id)
- `user_id`: 사장님 DB의 user_id (외부 참조, FK 아님) - 게스트는 NULL 가능
- `status`: 상태 (`active`, `closed`, `handoff`)
- `started_at`: 대화 시작 시각
- `ended_at`: 대화 종료 시각 (nullable)
- `inquiry_type`: 문의 유형 (`배송조회`, `주문결제`, `교환반품`, `회원계정`, `상품문의`, `적립금쿠폰`, `기타`)
- `satisfaction_score`: 만족도 점수 (1~5점)
- `resolved`: 해결 여부 (boolean)

**인덱스**:
- `idx_conversations_user_id`: user_id 조회용
- `idx_conversations_status`: 상태별 필터링용
- `idx_conversations_started_at`: 날짜별 정렬/필터링용

---

### 5. messages (메시지)

```sql
CREATE TABLE messages (
  id BIGSERIAL PRIMARY KEY,
  conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role VARCHAR(50) NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  message_type VARCHAR(50) NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'system', 'image')),
  attachment_url VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

**설명**: 실제 채팅 메시지 내용

**필드**:
- `id`: 메시지 고유 ID (PK)
- `conversation_id`: 대화 세션 ID (FK → conversations.id)
- `role`: 발신자 (`user`, `assistant`, `system`)
- `content`: 메시지 내용
- `message_type`: 메시지 유형 (`text`, `system`, `image`)
- `attachment_url`: 첨부파일 URL (nullable)
- `created_at`: 발신 시간

**인덱스**:
- `idx_messages_conversation_id`: 대화별 메시지 조회용

---

### 6. documents (문서)

```sql
CREATE TABLE documents (
  id BIGSERIAL PRIMARY KEY,
  store_id BIGINT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  title VARCHAR(500) NOT NULL,
  content TEXT NOT NULL,
  vector_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

**설명**: FAQ/공지사항 문서 (RAG용)

**필드**:
- `id`: 문서 고유 ID (PK)
- `store_id`: 업체 ID (FK → stores.id)
- `title`: 문서 제목
- `content`: 문서 내용
- `vector_ids`: Pinecone에 저장된 chunk ID 배열 (JSONB)
- `created_at`: 생성 일시

**참고**: FAQ와 공지사항을 통합 관리 (MVP)

---

### 7. handoff_tickets (상담 이관)

```sql
CREATE TABLE handoff_tickets (
  id BIGSERIAL PRIMARY KEY,
  store_id BIGINT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  contact_info VARCHAR(255) NOT NULL,
  inquiry TEXT NOT NULL,
  status VARCHAR(50) NOT NULL CHECK (status IN ('pending', 'in_progress', 'resolved')) DEFAULT 'pending',
  assigned_to BIGINT NULL REFERENCES staff_users(id) ON DELETE SET NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

**설명**: 상담원 이관 티켓 (사람 개입 케이스)

**필드**:
- `id`: 티켓 고유 ID (PK)
- `store_id`: 업체 ID (FK → stores.id)
- `conversation_id`: 대화 세션 ID (FK → conversations.id)
- `contact_info`: 고객 연락처
- `inquiry`: 문의 내용
- `status`: 상태 (`pending`, `in_progress`, `resolved`)
- `assigned_to`: 담당 상담원 ID (FK → staff_users.id, nullable)
- `created_at`: 생성 일시

**인덱스**:
- `idx_handoff_tickets_status`: 상태별 필터링용

---

### 8. retrieval_logs (검색 로그)

```sql
CREATE TABLE retrieval_logs (
  id BIGSERIAL PRIMARY KEY,
  conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  query TEXT NOT NULL,
  retrieved_chunks JSONB NOT NULL,
  answer TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
```

**설명**: RAG 검색 결과 로그 (대시보드/품질개선용)

**필드**:
- `id`: 로그 고유 ID (PK)
- `conversation_id`: 대화 세션 ID (FK → conversations.id)
- `query`: 사용자 질문
- `retrieved_chunks`: 검색된 문서 조각들 (JSONB)
- `answer`: 생성된 답변
- `created_at`: 생성 일시

**인덱스**:
- `idx_retrieval_logs_conversation_id`: 대화별 로그 조회용

---

## 🔄 핵심 시나리오

### 1️⃣ FAQ 답변 (RAG)

```
손님 질문
  → 벡터 DB (Pinecone) 검색
  → GPT 답변 생성
  → 대화 로그 저장 (messages + retrieval_logs)
```

### 2️⃣ 상담원 연결 (Handoff)

```
손님: "상담원 연결해주세요"
  → 챗봇: "연락처와 문의내용 남겨주세요"
  → handoff_tickets 생성 (status: pending)
  → conversations.status = 'handoff'
  → 대시보드에 표시
```

### 3️⃣ 배송조회 (로그인 기반)

```
1. 손님 로그인 → user_id 획득
2. user_id로 사장님 DB API 호출 → 주문/송장번호 조회
3. 송장번호로 배송조회 API 호출
4. 챗봇이 배송 상태 응답
```

---

## 📊 대시보드 쿼리 예시

### 오늘 상담 건수
```sql
SELECT COUNT(*) FROM conversations
WHERE DATE(started_at) = CURRENT_DATE;
```

### 평균 응답 시간 (분)
```sql
SELECT AVG(EXTRACT(EPOCH FROM (ended_at - started_at)) / 60)
FROM conversations
WHERE ended_at IS NOT NULL AND DATE(started_at) = CURRENT_DATE;
```

### 만족도 평균
```sql
SELECT AVG(satisfaction_score)
FROM conversations
WHERE satisfaction_score IS NOT NULL AND DATE(started_at) = CURRENT_DATE;
```

### 해결률 (%)
```sql
SELECT COUNT(CASE WHEN resolved = true THEN 1 END) * 100.0 / COUNT(*)
FROM conversations
WHERE DATE(started_at) = CURRENT_DATE AND resolved IS NOT NULL;
```

### 채널별 상담 건수
```sql
SELECT ch.channel_type, COUNT(c.id)
FROM conversations c
JOIN channels ch ON c.channel_id = ch.id
WHERE DATE(c.started_at) = CURRENT_DATE
GROUP BY ch.channel_type;
```

### 문의 유형별 건수
```sql
SELECT inquiry_type, COUNT(*)
FROM conversations
WHERE DATE(started_at) = CURRENT_DATE AND inquiry_type IS NOT NULL
GROUP BY inquiry_type
ORDER BY count DESC;
```

### 이관 대기 티켓
```sql
SELECT * FROM handoff_tickets
WHERE status = 'pending'
ORDER BY created_at;
```

---

## 🛠️ 데이터베이스 설정

### PostgreSQL 실행 (Docker)

```bash
docker run -d \
  --name cs-chatbot-db \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=cs_chatbot \
  -p 5432:5432 \
  postgres:15
```

### 스키마 생성

```bash
psql -h localhost -U postgres -d cs_chatbot -f schema.sql
```

스키마 파일은 `docs/schema.sql` 참고

---

## 📦 더미 데이터 매핑

| 엑셀 시트 | DB 위치 | 비고 |
| --- | --- | --- |
| **회원정보** | 사장님 DB (API) | PostgreSQL 저장 ❌ |
| **주문정보** | 사장님 DB (API) | PostgreSQL 저장 ❌ |
| **주문상세** | 사장님 DB (API) | PostgreSQL 저장 ❌ |
| **배송정보** | 사장님 DB (API) | PostgreSQL 저장 ❌ |
| **상품정보** | 사장님 DB (API) | PostgreSQL 저장 ❌ |
| **상담원정보** | `staff_users` | ✅ |
| **채팅세션** | `conversations` | ✅ |
| **채팅메시지** | `messages` | ✅ |
| **FAQ** | `documents` | ✅ |
| **공지사항** | `documents` | ✅ (FAQ와 통합) |
| **대시보드KPI** | (계산 값) | 집계 쿼리로 생성 |

---

## 🔍 인덱싱 전략

### 권장 인덱스

1. **conversations**
   - `user_id`: 외부 user_id 조회용
   - `status`: 상태별 필터링
   - `started_at`: 날짜별 정렬/필터링

2. **messages**
   - `conversation_id`: 대화별 메시지 조회

3. **handoff_tickets**
   - `status`: 대기 중인 티켓 조회

4. **retrieval_logs**
   - `conversation_id`: 대화별 검색 로그 조회

---

## 📚 참고사항

- 모든 ID는 `BIGSERIAL` (자동 증가) 사용
- 타임스탬프는 `TIMESTAMP` 타입, 기본값 `NOW()`
- 상태 값은 `CHECK` 제약조건으로 유효성 검증
- 외래키는 `ON DELETE CASCADE` 또는 `ON DELETE SET NULL` 설정
- `user_id`는 외부 시스템 참조이므로 FK가 아님
- `documents.vector_ids`는 Pinecone chunk ID 배열 저장용 JSONB
