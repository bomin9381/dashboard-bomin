/**
 * 문서 관리 API 라우트
 */

import { Router } from 'express';
import {
  getDocuments,
  getDocumentById,
  createDocument,
  updateDocument,
  deleteDocument,
} from '../services/documents.service.js';

const router = Router();

/**
 * GET /api/documents
 * 문서 목록 조회
 */
router.get('/', async (req, res, next) => {
  try {
    const storeId = req.query.storeId ? parseInt(req.query.storeId as string, 10) : undefined;
    
    const documents = await getDocuments(storeId);
    
    res.json({
      success: true,
      data: documents,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/documents/:id
 * 문서 상세 조회
 */
router.get('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    
    if (isNaN(id)) {
      return res.status(400).json({
        success: false,
        error: { message: '유효하지 않은 문서 ID입니다.' },
      });
    }
    
    const document = await getDocumentById(id);
    
    if (!document) {
      return res.status(404).json({
        success: false,
        error: { message: '문서를 찾을 수 없습니다.' },
      });
    }
    
    res.json({
      success: true,
      data: document,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/documents
 * 문서 생성 (DB 저장 + Pinecone 임베딩)
 */
router.post('/', async (req, res, next) => {
  try {
    const { storeId = 1, title, content } = req.body;
    
    if (!title || !content) {
      return res.status(400).json({
        success: false,
        error: { message: 'title과 content는 필수입니다.' },
      });
    }
    
    const document = await createDocument({
      storeId,
      title,
      content,
    });
    
    res.status(201).json({
      success: true,
      data: document,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/documents/:id
 * 문서 수정 (DB 업데이트 + Pinecone 재임베딩)
 */
router.patch('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    
    if (isNaN(id)) {
      return res.status(400).json({
        success: false,
        error: { message: '유효하지 않은 문서 ID입니다.' },
      });
    }
    
    const { title, content } = req.body;
    
    if (!title && !content) {
      return res.status(400).json({
        success: false,
        error: { message: 'title 또는 content 중 하나는 필수입니다.' },
      });
    }
    
    const document = await updateDocument(id, { title, content });
    
    res.json({
      success: true,
      data: document,
    });
  } catch (error: any) {
    if (error.message === '문서를 찾을 수 없습니다.') {
      return res.status(404).json({
        success: false,
        error: { message: error.message },
      });
    }
    next(error);
  }
});

/**
 * DELETE /api/documents/:id
 * 문서 삭제 (DB 삭제 + Pinecone 벡터 삭제)
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10);
    
    if (isNaN(id)) {
      return res.status(400).json({
        success: false,
        error: { message: '유효하지 않은 문서 ID입니다.' },
      });
    }
    
    await deleteDocument(id);
    
    res.json({
      success: true,
      message: '문서가 삭제되었습니다.',
    });
  } catch (error: any) {
    if (error.message === '문서를 찾을 수 없습니다.') {
      return res.status(404).json({
        success: false,
        error: { message: error.message },
      });
    }
    next(error);
  }
});

export default router;
