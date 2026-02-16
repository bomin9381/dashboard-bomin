/**
 * Express 앱 설정
 */

import express from 'express';
import cors from 'cors';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const app = express();

// CORS 설정 (Next.js 프론트와 통신)
app.use(
  cors({
    origin: [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      process.env.FRONTEND_URL || 'http://localhost:3000'
    ],
    credentials: true,
  })
);

// Body parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString(),
  });
});

// API routes
import dashboardRoutes from './routes/dashboard.routes.js';
import conversationsRoutes from './routes/conversations.routes.js';
import chatRoutes from './routes/chat.routes.js';
import handoffRoutes from './routes/handoff.routes.js';
import documentsRoutes from './routes/documents.routes.js';
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/conversations', conversationsRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/handoff', handoffRoutes);
app.use('/api/documents', documentsRoutes);

// 404 핸들러
app.use(notFoundHandler);

// 에러 핸들러 (마지막에 위치)
app.use(errorHandler);

export default app;
