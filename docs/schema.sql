-- =============================================
-- CS Chatbot MVP Schema
-- PostgreSQL 15+
-- =============================================

-- 1) stores
CREATE TABLE stores (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 2) channels
CREATE TABLE channels (
  id BIGSERIAL PRIMARY KEY,
  store_id BIGINT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  channel_type VARCHAR(50) NOT NULL CHECK (channel_type IN ('web', 'mobile', 'kakao', 'chatbot')),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 3) staff_users
CREATE TABLE staff_users (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  role VARCHAR(50) NOT NULL CHECK (role IN ('admin', 'agent')),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 4) conversations
CREATE TABLE conversations (
  id BIGSERIAL PRIMARY KEY,
  store_id BIGINT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  channel_id BIGINT NOT NULL REFERENCES channels(id) ON DELETE CASCADE,
  user_id VARCHAR(255) NULL, -- External user_id (Owner DB), guest면 NULL 가능
  status VARCHAR(50) NOT NULL CHECK (status IN ('active', 'closed', 'handoff')) DEFAULT 'active',
  started_at TIMESTAMP NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMP NULL,
  inquiry_type VARCHAR(100) NULL,
  satisfaction_score INTEGER NULL CHECK (satisfaction_score BETWEEN 1 AND 5),
  resolved BOOLEAN NULL
);

-- 5) messages
CREATE TABLE messages (
  id BIGSERIAL PRIMARY KEY,
  conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role VARCHAR(50) NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  message_type VARCHAR(50) NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'system', 'image')),
  attachment_url VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 6) documents
CREATE TABLE documents (
  id BIGSERIAL PRIMARY KEY,
  store_id BIGINT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  title VARCHAR(500) NOT NULL,
  content TEXT NOT NULL,
  vector_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 7) handoff_tickets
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

-- 8) retrieval_logs
CREATE TABLE retrieval_logs (
  id BIGSERIAL PRIMARY KEY,
  conversation_id BIGINT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  query TEXT NOT NULL,
  retrieved_chunks JSONB NOT NULL,
  answer TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- indexes
CREATE INDEX idx_conversations_user_id ON conversations(user_id);
CREATE INDEX idx_conversations_status ON conversations(status);
CREATE INDEX idx_conversations_started_at ON conversations(started_at);
CREATE INDEX idx_messages_conversation_id ON messages(conversation_id);
CREATE INDEX idx_handoff_tickets_status ON handoff_tickets(status);
CREATE INDEX idx_retrieval_logs_conversation_id ON retrieval_logs(conversation_id);

-- 코멘트 (문서화)
COMMENT ON TABLE conversations IS '고객과의 대화 세션';
COMMENT ON COLUMN conversations.user_id IS '사장님 DB의 user_id (API로 조회), 게스트는 NULL';
COMMENT ON COLUMN conversations.inquiry_type IS '배송조회/주문결제/교환반품/회원계정/상품문의/적립금쿠폰/기타';
COMMENT ON TABLE retrieval_logs IS 'RAG 검색 결과 로그 (대시보드/품질개선용)';
COMMENT ON COLUMN documents.vector_ids IS 'Pinecone에 저장된 chunk ID 배열';
