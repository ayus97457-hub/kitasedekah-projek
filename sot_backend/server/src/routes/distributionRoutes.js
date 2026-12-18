import { Router } from 'express';
import {
  getDistributionById,
  getDistributions,
  postDistribution,
  putDistribution,
  removeDistribution,
} from '../controllers/distributionController.js';
import { requireRole, verifyToken } from '../middleware/authMiddleware.js';
import { requireBodyFields } from '../middleware/validateMiddleware.js';

const distributionRouter = Router();

distributionRouter.get('/', getDistributions);
distributionRouter.get('/:id', getDistributionById);

distributionRouter.post(
  '/',
  verifyToken,
  requireRole('Admin Sedekah'),
  requireBodyFields(['programId', 'recipient', 'category', 'amount']),
  postDistribution
);
distributionRouter.put(
  '/:id',
  verifyToken,
  requireRole('Admin Sedekah'),
  putDistribution
);
distributionRouter.patch(
  '/:id',
  verifyToken,
  requireRole('Admin Sedekah'),
  putDistribution
);
distributionRouter.delete(
  '/:id',
  verifyToken,
  requireRole('Admin Sedekah'),
  removeDistribution
);

export default distributionRouter;
