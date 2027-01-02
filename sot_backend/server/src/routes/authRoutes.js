import { Router } from 'express';
import {
  getMe,
  login,
  logout,
  updatePassword,
} from '../controllers/authController.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import { noCacheHeaders } from '../middleware/cacheMiddleware.js';
import { requireBodyFields } from '../middleware/validateMiddleware.js';

const authRouter = Router();

authRouter.use(noCacheHeaders);

authRouter.post('/login', requireBodyFields(['email', 'password']), login);
authRouter.post('/logout', logout);
authRouter.get('/me', verifyToken, getMe);
authRouter.patch(
  '/password',
  verifyToken,
  requireBodyFields(['currentPassword', 'newPassword']),
  updatePassword
);

export default authRouter;
