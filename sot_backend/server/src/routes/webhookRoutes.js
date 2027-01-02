import { Router } from 'express';
import { getWebhookLogs } from '../controllers/donationController.js';
import { requireRole, verifyToken } from '../middleware/authMiddleware.js';
import { noCacheHeaders } from '../middleware/cacheMiddleware.js';

const webhookRouter = Router();

webhookRouter.use(
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Sedekah', 'super_admin')
);
webhookRouter.get('/logs', getWebhookLogs);

export default webhookRouter;
