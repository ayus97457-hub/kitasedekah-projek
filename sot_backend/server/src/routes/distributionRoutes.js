import { Router } from 'express';
import {
  getDistributionById,
  getDistributions,
  postDistribution,
  putDistribution,
  removeDistribution,
} from '../controllers/distributionController.js';
import { requireRole, verifyToken } from '../middleware/authMiddleware.js';
import { noCacheHeaders } from '../middleware/cacheMiddleware.js';
import { requireBodyFields } from '../middleware/validateMiddleware.js';

const distributionRouter = Router();

distributionRouter.get('/', getDistributions);
distributionRouter.get('/:id', getDistributionById);

distributionRouter.post(
  '/',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Sedekah', 'super_admin'),
  requireBodyFields(['programId', 'recipient', 'category', 'amount']),
  postDistribution
);
distributionRouter.put(
  '/:id',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Sedekah', 'super_admin'),
  putDistribution
);
distributionRouter.patch(
  '/:id',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Sedekah', 'super_admin'),
  putDistribution
);
distributionRouter.delete(
  '/:id',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Sedekah', 'super_admin'),
  removeDistribution
);

export default distributionRouter;
