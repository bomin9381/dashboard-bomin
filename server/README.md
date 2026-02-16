# CS 챗봇 백엔드 서버

## 🚀 시작하기

### 1. 환경 변수 설정

`.env` 파일을 생성하고 다음 내용을 입력하세요:

```bash
# Server
PORT=3001
NODE_ENV=development

# PostgreSQL
DB_HOST=localhost
DB_PORT=5432
DB_NAME=cs_chatbot
DB_USER=postgres
DB_PASSWORD=postgres123

# OpenAI (필수)
OPENAI_API_KEY=sk-your-openai-api-key-here

# Pinecone (필수)
PINECONE_API_KEY=your-pinecone-api-key-here
PINECONE_INDEX_NAME=cs-chatbot
PINECONE_ENVIRONMENT=us-east-1

# 사장님 DB API (외부 시스템)
OWNER_API_BASE_URL=http://3.39.239.142:3000
```

### 2. API 키 발급

#### OpenAI API 키
1. https://platform.openai.com/api-keys 접속
2. "Create new secret key" 클릭
3. 키 복사 후 `.env` 파일의 `OPENAI_API_KEY`에 입력

#### Pinecone API 키
1. https://app.pinecone.io/ 접속
2. API Keys 메뉴에서 키 확인
3. 키 복사 후 `.env` 파일의 `PINECONE_API_KEY`에 입력
4. Index 생성 (이름: `cs-chatbot`, Dimension: 1536, Metric: cosine, Serverless)

### 2-1. .env 파일 생성

`server/.env` 파일을 생성하고 다음 내용을 입력:

```bash
# Server
PORT=3001
NODE_ENV=development

# PostgreSQL
DB_HOST=localhost
DB_PORT=5432
DB_NAME=cs_chatbot
DB_USER=postgres
DB_PASSWORD=postgres123

# OpenAI (필수)
OPENAI_API_KEY=sk-your-openai-api-key-here

# Pinecone (필수)
PINECONE_API_KEY=your-pinecone-api-key-here
PINECONE_INDEX_NAME=cs-chatbot
PINECONE_ENVIRONMENT=us-east-1

# 사장님 DB API (외부 시스템)
OWNER_API_BASE_URL=http://3.39.239.142:3000
```

**⚠️ 중요**: `OPENAI_API_KEY`와 `PINECONE_API_KEY`는 실제 키로 교체해야 합니다.

### 3. 의존성 설치

```bash
npm install
```

### 4. 서버 실행

```bash
# 개발 모드 (hot reload)
npm run dev

# 프로덕션 빌드
npm run build
npm start
```

### 5. 실행 전 체크리스트

```bash
# 설정 확인
npm run check
```

이 스크립트는 다음을 확인합니다:
- ✅ 환경 변수 설정 (OPENAI_API_KEY, PINECONE_API_KEY 등)
- ✅ Pinecone Index 존재 여부
- ✅ PostgreSQL 연결 및 documents 테이블
- ✅ 문서 임베딩 상태

### 6. 문서 임베딩

```bash
# PostgreSQL의 documents를 Pinecone에 임베딩
npm run embed
```

**중요**: 
- Pinecone Index가 없으면 자동 생성 (Dimension: 1536, Metric: cosine, Serverless)
- 이미 임베딩된 문서는 스킵
- 정상 로그: `✔ 총 N chunks 생성`, `✔ Pinecone 업로드 완료`

### 7. Pinecone Query 테스트

```bash
# 검색 기능 테스트
npm run test:query
```

**정상 결과**:
- Score 0.7 이상이면 RAG 품질 양호
- document_id, 제목, 내용이 표시됨

### 8. Health Check

```bash
curl http://localhost:3001/api/health
```

### 9. RAG API 테스트

```bash
# ⚠️ 주의: "배송 조회"는 의도 분기로 Owner API로 갑니다
# RAG 테스트는 FAQ 질문으로 해야 합니다

curl -X POST http://localhost:3001/api/chat/query \
  -H "Content-Type: application/json" \
  -d '{
    "message": "반품은 어떻게 하나요?",
    "conversationId": 1
  }'
```

## 📁 프로젝트 구조

```
server/
├── src/
│   ├── config/          # 설정 파일
│   │   ├── env.ts       # 환경 변수
│   │   ├── openai.ts    # OpenAI 클라이언트
│   │   └── pinecone.ts  # Pinecone 클라이언트
│   ├── db/              # 데이터베이스
│   │   └── pool.ts      # PostgreSQL 연결 풀
│   ├── middleware/      # 미들웨어
│   │   └── errorHandler.ts
│   ├── services/        # 비즈니스 로직
│   │   ├── chat.service.ts
│   │   ├── intent.service.ts
│   │   ├── owner.service.ts
│   │   ├── rag.service.ts
│   │   └── handoff.service.ts
│   ├── routes/          # API 라우트
│   ├── app.ts           # Express 앱 설정
│   └── server.ts        # 서버 시작
├── .env                 # 환경 변수 (직접 생성)
├── package.json
└── tsconfig.json
```

## 🔧 주요 기능

- ✅ Express + TypeScript
- ✅ PostgreSQL 연결 풀
- ✅ OpenAI 클라이언트
- ✅ Pinecone 클라이언트
- ✅ 에러 핸들링 미들웨어
- ✅ CORS 설정

## 📝 API 엔드포인트

### Health Check
```
GET /api/health
```

### 대시보드 (예정)
```
GET /api/dashboard/stats
```

### 채팅 (예정)
```
POST /api/chat/query
```

### 이관 (예정)
```
POST /api/handoff
```
