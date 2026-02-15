/**
 * 환경 변수 설정
 */

import dotenv from 'dotenv';

dotenv.config();

export const config = {
  server: {
    port: parseInt(process.env.PORT || '3001', 10),
    nodeEnv: process.env.NODE_ENV || 'development',
  },
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    database: process.env.DB_NAME || 'cs_chatbot',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres123',
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
  },
  pinecone: {
    apiKey: process.env.PINECONE_API_KEY || '',
    indexName: process.env.PINECONE_INDEX_NAME || 'cs-chatbot',
    environment: process.env.PINECONE_ENVIRONMENT || 'us-east-1',
  },
  ownerApi: {
    baseUrl: process.env.OWNER_API_BASE_URL || 'http://3.39.239.142:3000',
  },
} as const;

// 필수 환경 변수 검증
if (!config.openai.apiKey) {
  console.warn('⚠️  OPENAI_API_KEY가 설정되지 않았습니다.');
}

if (!config.pinecone.apiKey) {
  console.warn('⚠️  PINECONE_API_KEY가 설정되지 않았습니다.');
}
