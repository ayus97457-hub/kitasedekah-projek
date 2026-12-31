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
import { sendSuccess } from './utils/responseHelper.js';

const app = express();

app.set('trust proxy', 1);
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

function isOriginAllowed(origin) {
  if (!origin) return true;
  return env.corsOrigins.some((allowed) => {
    if (allowed === '*' || allowed === origin) return true;
    if (allowed.includes('*')) {
      const escaped = allowed
        .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*');
      return new RegExp(`^${escaped}$`, 'i').test(origin);
    }
    return false;
  });
}

app.use(
  cors({
    origin(origin, callback) {
      if (isOriginAllowed(origin)) {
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

app.get('/', (req, res) => {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Kitasedekah.id Backend API v1 aktif. Gunakan /api/v1/health untuk cek kesehatan.',
    data: {
      service: 'kitasedekah-backend',
      healthEndpoint: '/api/v1/health',
    },
  });
});

app.use('/api/v1', apiRouter);

app.use(notFoundHandler);
app.use(globalErrorHandler);

export default app;
