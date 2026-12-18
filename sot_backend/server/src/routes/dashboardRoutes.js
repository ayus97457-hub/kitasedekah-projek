import { Router } from 'express';
import {
  fetchContentDashboard,
  fetchExecutiveAnalytics,
  fetchFinanceDashboard,
} from '../controllers/dashboardController.js';
import { requireRole, verifyToken } from '../middleware/authMiddleware.js';

const dashboardRouter = Router();

dashboardRouter.use(verifyToken);

dashboardRouter.get('/finance', requireRole('Admin Sedekah'), fetchFinanceDashboard);
dashboardRouter.get('/content', requireRole('Admin Konten'), fetchContentDashboard);
dashboardRouter.get('/analytics', fetchExecutiveAnalytics);

export default dashboardRouter;
