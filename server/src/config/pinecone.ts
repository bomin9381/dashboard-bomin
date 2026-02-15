/**
 * Pinecone 설정 및 클라이언트
 */

import { Pinecone } from '@pinecone-database/pinecone';
import { config } from './env.js';

let pineconeClient: Pinecone | null = null;

/**
 * Pinecone 클라이언트 초기화
 */
export async function initPinecone(): Promise<Pinecone> {
  if (!config.pinecone.apiKey) {
    throw new Error('PINECONE_API_KEY가 설정되지 않았습니다.');
  }

  if (pineconeClient) {
    return pineconeClient;
  }

  pineconeClient = new Pinecone({
    apiKey: config.pinecone.apiKey,
  });

  console.log('✅ Pinecone 클라이언트 초기화 완료');
  return pineconeClient;
}

/**
 * Pinecone Index 가져오기
 */
export async function getPineconeIndex() {
  const client = await initPinecone();
  const index = client.index(config.pinecone.indexName);
  return index;
}
