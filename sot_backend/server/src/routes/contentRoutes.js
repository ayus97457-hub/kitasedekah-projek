import { Router } from 'express';
import {
  getActivities,
  getArticleById,
  getArticles,
  getConfigs,
  getFaqs,
  getPaymentChannels,
  postActivity,
  postArticle,
  putActivity,
  putArticle,
  putConfig,
  removeActivity,
  removeArticle,
} from '../controllers/contentController.js';
import {
  optionalVerifyToken,
  requireRole,
  verifyToken,
} from '../middleware/authMiddleware.js';
import { requireBodyFields } from '../middleware/validateMiddleware.js';

export const articleRouter = Router();
articleRouter.get('/', optionalVerifyToken, getArticles);
articleRouter.get('/:id', optionalVerifyToken, getArticleById);
articleRouter.post(
  '/',
  verifyToken,
  requireRole('Admin Konten'),
  requireBodyFields(['title', 'category', 'summary', 'content']),
  postArticle
);
articleRouter.put('/:id', verifyToken, requireRole('Admin Konten'), putArticle);
articleRouter.patch('/:id', verifyToken, requireRole('Admin Konten'), putArticle);
articleRouter.delete('/:id', verifyToken, requireRole('Admin Konten'), removeArticle);

export const activityRouter = Router();
activityRouter.get('/', getActivities);
activityRouter.post(
  '/',
  verifyToken,
  requireRole('Admin Konten'),
  requireBodyFields(['title', 'location', 'image', 'description']),
  postActivity
);
activityRouter.put('/:id', verifyToken, requireRole('Admin Konten'), putActivity);
activityRouter.patch('/:id', verifyToken, requireRole('Admin Konten'), putActivity);
activityRouter.delete('/:id', verifyToken, requireRole('Admin Konten'), removeActivity);

export const configRouter = Router();
configRouter.get('/', getConfigs);
configRouter.put(
  '/:key',
  verifyToken,
  requireBodyFields(['value']),
  putConfig
);

export const faqRouter = Router();
faqRouter.get('/', getFaqs);

export const paymentChannelRouter = Router();
paymentChannelRouter.get('/', getPaymentChannels);
