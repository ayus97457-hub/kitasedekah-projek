import { Router } from 'express';
import {
  getProgramById,
  getProgramCategories,
  getPrograms,
  postProgram,
  postProgramCategory,
  putProgram,
  removeProgram,
  removeProgramCategory,
} from '../controllers/programController.js';
import { requireRole, verifyToken } from '../middleware/authMiddleware.js';
import { noCacheHeaders } from '../middleware/cacheMiddleware.js';
import { requireBodyFields } from '../middleware/validateMiddleware.js';

const programRouter = Router();

programRouter.get('/', getPrograms);
programRouter.get('/:id', getProgramById);

programRouter.post(
  '/',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Konten', 'super_admin'),
  requireBodyFields(['title', 'target', 'description']),
  postProgram
);
programRouter.put(
  '/:id',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Konten', 'super_admin'),
  putProgram
);
programRouter.patch(
  '/:id',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Konten', 'super_admin'),
  putProgram
);
programRouter.delete(
  '/:id',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Konten', 'super_admin'),
  removeProgram
);

export const programCategoryRouter = Router();
programCategoryRouter.get('/', getProgramCategories);
programCategoryRouter.post(
  '/',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Konten', 'super_admin'),
  requireBodyFields(['name']),
  postProgramCategory
);
programCategoryRouter.delete(
  '/:id',
  noCacheHeaders,
  verifyToken,
  requireRole('Admin Konten', 'super_admin'),
  removeProgramCategory
);

export default programRouter;
