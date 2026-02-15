/**
 * OpenAI 설정 및 클라이언트
 */

import OpenAI from 'openai';
import { config } from './env.js';

let openaiClient: OpenAI | null = null;

/**
 * OpenAI 클라이언트 초기화
 */
export function initOpenAI(): OpenAI {
  if (!config.openai.apiKey) {
    throw new Error('OPENAI_API_KEY가 설정되지 않았습니다.');
  }

  if (openaiClient) {
    return openaiClient;
  }

  openaiClient = new OpenAI({
    apiKey: config.openai.apiKey,
  });

  console.log('✅ OpenAI 클라이언트 초기화 완료');
  return openaiClient;
}

/**
 * OpenAI 클라이언트 가져오기
 */
export function getOpenAIClient(): OpenAI {
  if (!openaiClient) {
    return initOpenAI();
  }
  return openaiClient;
}
