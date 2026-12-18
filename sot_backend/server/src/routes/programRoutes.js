import { Router } from 'express';
import {
  getProgramById,
  getPrograms,
  postProgram,
  putProgram,
  removeProgram,
} from '../controllers/programController.js';
import { requireRole, verifyToken } from '../middleware/authMiddleware.js';
import { requireBodyFields } from '../middleware/validateMiddleware.js';

const programRouter = Router();

programRouter.get('/', getPrograms);
programRouter.get('/:id', getProgramById);

programRouter.post(
  '/',
  verifyToken,
  requireRole('Admin Konten'),
  requireBodyFields(['title', 'category', 'target', 'description']),
  postProgram
);
programRouter.put('/:id', verifyToken, requireRole('Admin Konten'), putProgram);
programRouter.patch('/:id', verifyToken, requireRole('Admin Konten'), putProgram);
programRouter.delete('/:id', verifyToken, requireRole('Admin Konten'), removeProgram);

export default programRouter;
