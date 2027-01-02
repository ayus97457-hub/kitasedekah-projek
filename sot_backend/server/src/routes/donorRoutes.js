import { Router } from 'express';
import { getDonorById, getDonors } from '../controllers/userController.js';
import { requireRole, verifyToken } from '../middleware/authMiddleware.js';
import { noCacheHeaders } from '../middleware/cacheMiddleware.js';

const donorRouter = Router();

donorRouter.use(
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Sedekah', 'super_admin')
);

donorRouter.get('/', getDonors);
donorRouter.get('/:id', getDonorById);

export default donorRouter;
