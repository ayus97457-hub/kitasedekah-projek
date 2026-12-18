import { Router } from 'express';
import {
  getUsers,
  patchUserStatus,
  postUser,
  putUser,
  removeUser,
} from '../controllers/userController.js';
import { verifyToken } from '../middleware/authMiddleware.js';
import { requireBodyFields } from '../middleware/validateMiddleware.js';

const userRouter = Router();

userRouter.use(verifyToken);

userRouter.get('/', getUsers);
userRouter.post(
  '/',
  requireBodyFields(['name', 'email', 'password', 'role']),
  postUser
);
userRouter.put('/:id', putUser);
userRouter.patch('/:id', putUser);
userRouter.patch('/:id/status', patchUserStatus);
userRouter.delete('/:id', removeUser);

export default userRouter;
