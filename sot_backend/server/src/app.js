import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import {
  globalErrorHandler,
  notFoundHandler,
} from './middleware/errorMiddleware.js';
import apiRouter from './routes/index.js';
import { AppError } from './utils/appError.js';

const app = express();

app.use(helmet());

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(
        new AppError(
          `Origin ${origin} tidak diizinkan oleh kebijakan CORS`,
          403,
          'CORS_FORBIDDEN'
        )
      );
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '5mb' }));

app.use('/api/v1', apiRouter);

app.use(notFoundHandler);
app.use(globalErrorHandler);

export default app;
