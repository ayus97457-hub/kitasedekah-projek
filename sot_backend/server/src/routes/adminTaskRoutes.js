import { Router } from 'express';
import {
  getAdminTasks,
  postAdminTask,
  putAdminTask,
  removeAdminTask,
} from '../controllers/adminTaskController.js';
import { requireRole, verifyToken } from '../middleware/authMiddleware.js';
import { noCacheHeaders } from '../middleware/cacheMiddleware.js';
import { requireBodyFields } from '../middleware/validateMiddleware.js';

const adminTaskRouter = Router();

adminTaskRouter.use(noCacheHeaders, verifyToken, requireRole('super_admin'));

adminTaskRouter.get('/', getAdminTasks);
adminTaskRouter.post('/', requireBodyFields(['title']), postAdminTask);
adminTaskRouter.put('/:id', putAdminTask);
adminTaskRouter.patch('/:id', putAdminTask);
adminTaskRouter.delete('/:id', removeAdminTask);

export default adminTaskRouter;
