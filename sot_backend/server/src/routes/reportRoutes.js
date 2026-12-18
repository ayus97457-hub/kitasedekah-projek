import { Router } from 'express';
import { fetchFinancialReport } from '../controllers/distributionController.js';
import { requireRole, verifyToken } from '../middleware/authMiddleware.js';

const reportRouter = Router();

reportRouter.use(verifyToken, requireRole('Admin Sedekah'));
reportRouter.get('/financials', fetchFinancialReport);

export default reportRouter;
