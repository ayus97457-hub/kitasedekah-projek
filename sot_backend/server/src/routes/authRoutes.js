import { Router } from 'express';
import { getMe, login, updatePassword } from '../controllers/authController.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import { requireBodyFields } from '../middleware/validateMiddleware.js';

const authRouter = Router();

authRouter.post('/login', requireBodyFields(['email', 'password']), login);
authRouter.get('/me', verifyToken, getMe);
authRouter.patch(
  '/password',
  verifyToken,
  requireBodyFields(['currentPassword', 'newPassword']),
  updatePassword
);

export default authRouter;
