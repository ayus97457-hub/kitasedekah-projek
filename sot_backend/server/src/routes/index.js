import { Router } from 'express';
import adminTaskRouter from './adminTaskRoutes.js';
import authRouter from './authRoutes.js';
import {
  activityRouter,
  articleRouter,
  configRouter,
  faqRouter,
  paymentChannelRouter,
} from './contentRoutes.js';
import dashboardRouter from './dashboardRoutes.js';
import distributionRouter from './distributionRoutes.js';
import donationRouter from './donationRoutes.js';
import donorRouter from './donorRoutes.js';
import healthRouter from './healthRoutes.js';
import programRouter, { programCategoryRouter } from './programRoutes.js';
import publicRouter from './publicRoutes.js';
import reportRouter from './reportRoutes.js';
import userRouter from './userRoutes.js';
import webhookRouter from './webhookRoutes.js';
import whatsappRouter from './whatsappRoutes.js';

const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/public', publicRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/users', userRouter);
apiRouter.use('/donors', donorRouter);
apiRouter.use('/admin-tasks', adminTaskRouter);
apiRouter.use('/dashboard', dashboardRouter);
apiRouter.use('/programs', programRouter);
apiRouter.use('/program-categories', programCategoryRouter);
apiRouter.use('/articles', articleRouter);
apiRouter.use('/activities', activityRouter);
apiRouter.use('/configs', configRouter);
apiRouter.use('/faqs', faqRouter);
apiRouter.use('/payment-channels', paymentChannelRouter);
apiRouter.use('/donations', donationRouter);
apiRouter.use('/webhooks', webhookRouter);
apiRouter.use('/whatsapp', whatsappRouter);
apiRouter.use('/distributions', distributionRouter);
apiRouter.use('/reports', reportRouter);

export default apiRouter;
