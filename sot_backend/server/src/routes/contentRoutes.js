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
import { noCacheHeaders } from '../middleware/cacheMiddleware.js';
import { requireBodyFields } from '../middleware/validateMiddleware.js';

export const articleRouter = Router();
articleRouter.get('/', optionalVerifyToken, getArticles);
articleRouter.get('/:id', optionalVerifyToken, getArticleById);
articleRouter.post(
  '/',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Konten', 'super_admin'),
  requireBodyFields(['title', 'category', 'summary', 'content']),
  postArticle
);
articleRouter.put(
  '/:id',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Konten', 'super_admin'),
  putArticle
);
articleRouter.patch(
  '/:id',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Konten', 'super_admin'),
  putArticle
);
articleRouter.delete(
  '/:id',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Konten', 'super_admin'),
  removeArticle
);

export const activityRouter = Router();
activityRouter.get('/', getActivities);
activityRouter.post(
  '/',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Konten', 'super_admin'),
  requireBodyFields(['title', 'location', 'image', 'description']),
  postActivity
);
activityRouter.put(
  '/:id',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Konten', 'super_admin'),
  putActivity
);
activityRouter.patch(
  '/:id',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Konten', 'super_admin'),
  putActivity
);
activityRouter.delete(
  '/:id',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Konten', 'super_admin'),
  removeActivity
);

export const configRouter = Router();
configRouter.get('/', getConfigs);
configRouter.put(
  '/:key',
  noCacheHeaders,
  verifyToken,
  requireRole('super_admin'),
  requireBodyFields(['value']),
  putConfig
);

export const faqRouter = Router();
faqRouter.get('/', getFaqs);

export const paymentChannelRouter = Router();
paymentChannelRouter.get('/', getPaymentChannels);
