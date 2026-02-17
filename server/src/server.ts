/**
 * 서버 시작
 */

import app from './app.js';
import { config } from './config/env.js';
import { pool } from './db/pool.js';

// 서버 타임존 UTC로 고정
process.env.TZ = 'UTC';

// 서버 타임존 확인 로그
console.log('[Server] 현재 시간 (UTC):', new Date().toISOString());
console.log('[Server] 현재 시간 (Local):', new Date().toLocaleString());
console.log('[Server] 타임존:', Intl.DateTimeFormat().resolvedOptions().timeZone);
console.log('[Server] TZ 환경변수:', process.env.TZ);

const PORT = config.server.port;

// 서버 시작
const server = app.listen(PORT, () => {
  console.log(`
🚀 서버가 시작되었습니다!
📍 포트: ${PORT}
🌍 환경: ${config.server.nodeEnv}
📅 시간: ${new Date().toISOString()}
  `);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM 신호 수신, 서버 종료 중...');
  server.close(async () => {
    await pool.end();
    console.log('서버가 정상적으로 종료되었습니다.');
    process.exit(0);
  });
});

process.on('SIGINT', async () => {
  console.log('\nSIGINT 신호 수신, 서버 종료 중...');
  server.close(async () => {
    await pool.end();
    console.log('서버가 정상적으로 종료되었습니다.');
    process.exit(0);
  });
});
