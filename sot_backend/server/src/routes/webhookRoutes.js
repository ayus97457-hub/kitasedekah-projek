import { Router } from 'express';
import { getWebhookLogs } from '../controllers/donationController.js';
import { requireRole, verifyToken } from '../middleware/authMiddleware.js';

const webhookRouter = Router();

webhookRouter.use(verifyToken, requireRole('Admin Sedekah'));
webhookRouter.get('/logs', getWebhookLogs);

export default webhookRouter;
