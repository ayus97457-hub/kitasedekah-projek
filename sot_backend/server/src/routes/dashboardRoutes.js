import { Router } from 'express';
import {
  fetchContentDashboard,
  fetchExecutiveAnalytics,
  fetchFinanceDashboard,
} from '../controllers/dashboardController.js';
import { requireRole, verifyToken } from '../middleware/authMiddleware.js';
import { noCacheHeaders } from '../middleware/cacheMiddleware.js';

const dashboardRouter = Router();

dashboardRouter.use(noCacheHeaders, verifyToken);

dashboardRouter.get(
  '/finance',
  requireRole('Admin Sedekah', 'super_admin'),
  fetchFinanceDashboard
);
dashboardRouter.get(
  '/content',
  requireRole('Admin Konten', 'super_admin'),
  fetchContentDashboard
);
dashboardRouter.get(
  '/analytics',
  requireRole('super_admin'),
  fetchExecutiveAnalytics
);

export default dashboardRouter;
