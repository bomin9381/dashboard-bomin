/**
 * PostgreSQL 연결 풀
 */

import pg from 'pg';
import { config } from '../config/env.js';

const { Pool } = pg;

export const pool = new Pool({
  host: config.db.host,
  port: config.db.port,
  database: config.db.database,
  user: config.db.user,
  password: config.db.password,
  max: 20, // 최대 연결 수
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// 연결 테스트 및 타임존 설정
pool.on('connect', async (client) => {
  console.log('✅ PostgreSQL 연결 성공');
  // 각 연결마다 UTC 타임존으로 설정
  try {
    await client.query("SET timezone = 'UTC'");
    console.log('✅ PostgreSQL 타임존 UTC로 설정 완료');
  } catch (error) {
    console.error('⚠️ PostgreSQL 타임존 설정 실패:', error);
  }
});

pool.on('error', (err) => {
  console.error('❌ PostgreSQL 연결 오류:', err);
});

/**
 * 연결 풀 종료
 */
export async function closePool() {
  await pool.end();
}
