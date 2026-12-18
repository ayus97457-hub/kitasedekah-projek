import { Router } from 'express';
import { fetchPublicOverview } from '../controllers/dashboardController.js';

const publicRouter = Router();

publicRouter.get('/overview', fetchPublicOverview);

export default publicRouter;
