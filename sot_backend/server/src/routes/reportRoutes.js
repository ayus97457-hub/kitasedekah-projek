import { Router } from 'express';
import { fetchCrossAdminReport } from '../controllers/dashboardController.js';
import { fetchFinancialReport } from '../controllers/distributionController.js';
import { requireRole, verifyToken } from '../middleware/authMiddleware.js';
import { noCacheHeaders } from '../middleware/cacheMiddleware.js';

const reportRouter = Router();

reportRouter.use(noCacheHeaders, verifyToken);

reportRouter.get(
  '/financials',
  requireRole('Admin Sedekah', 'super_admin'),
  fetchFinancialReport
);
reportRouter.get(
  '/cross-admin',
  requireRole('super_admin'),
  fetchCrossAdminReport
);

export default reportRouter;
