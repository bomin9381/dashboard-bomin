/**
 * 서버 시작
 */

import app from './app.js';
import { config } from './config/env.js';
import { pool } from './db/pool.js';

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
