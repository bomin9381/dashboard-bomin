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
4. Index 생성 (이름: `cs-chatbot`)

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

### 5. Health Check

```bash
curl http://localhost:3001/api/health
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
