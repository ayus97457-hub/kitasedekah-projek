import { Router } from 'express';
import { getDonorById, getDonors } from '../controllers/userController.js';
import { verifyToken } from '../middleware/authMiddleware.js';

const donorRouter = Router();

donorRouter.use(verifyToken);

donorRouter.get('/', getDonors);
donorRouter.get('/:id', getDonorById);

export default donorRouter;
