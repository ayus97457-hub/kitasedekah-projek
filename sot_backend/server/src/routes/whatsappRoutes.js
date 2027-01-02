import { Router } from 'express';
import {
  getWhatsappDeviceStatus,
  getWhatsappLogs,
  postSendWhatsapp,
} from '../controllers/whatsappController.js';
import { requireRole, verifyToken } from '../middleware/authMiddleware.js';
import { noCacheHeaders } from '../middleware/cacheMiddleware.js';
import { requireBodyFields } from '../middleware/validateMiddleware.js';

const whatsappRouter = Router();

whatsappRouter.use(
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Sedekah', 'super_admin')
);

whatsappRouter.get('/device', getWhatsappDeviceStatus);
whatsappRouter.post(
  '/send',
  requireBodyFields(['phone', 'message']),
  postSendWhatsapp
);
whatsappRouter.get('/logs', getWhatsappLogs);

export default whatsappRouter;
