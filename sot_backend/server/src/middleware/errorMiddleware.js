import { env } from '../config/env.js';
import { AppError } from '../utils/appError.js';
import { sendError } from '../utils/responseHelper.js';

const MYSQL_ERROR_MAP = {
  ER_DUP_ENTRY: {
    statusCode: 409,
    code: 'CONFLICT',
    message: 'Data sudah terdaftar atau terjadi duplikasi pada basis data',
  },
  ER_NO_REFERENCED_ROW_2: {
    statusCode: 422,
    code: 'UNPROCESSABLE_ENTITY',
    message: 'Referensi data terkait tidak ditemukan pada basis data',
  },
  ER_NO_REFERENCED_ROW: {
    statusCode: 422,
    code: 'UNPROCESSABLE_ENTITY',
    message: 'Referensi data terkait tidak ditemukan pada basis data',
  },
  ER_ROW_IS_REFERENCED_2: {
    statusCode: 409,
    code: 'CONFLICT',
    message: 'Data tidak dapat dihapus karena masih berelasi dengan data lain',
  },
  ER_ROW_IS_REFERENCED: {
    statusCode: 409,
    code: 'CONFLICT',
    message: 'Data tidak dapat dihapus karena masih berelasi dengan data lain',
  },
  ECONNREFUSED: {
    statusCode: 500,
    code: 'DATABASE_UNAVAILABLE',
    message: 'Koneksi ke basis data MySQL tidak tersedia',
  },
};

/**
 * Middleware 404 untuk endpoint yang tidak terdaftar.
 */
export function notFoundHandler(req, res, next) {
  next(
    new AppError(
      `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
      404,
      'NOT_FOUND'
    )
  );
}

/**
 * Global error handler terpusat untuk AppError, error parsing JSON, dan error MySQL.
 */
export function globalErrorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof AppError) {
    return sendError(res, {
      statusCode: err.statusCode,
      message: err.message,
      code: err.code,
      details: err.details,
    });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, {
      statusCode: 400,
      message: 'Format JSON pada request body tidak valid',
      code: 'BAD_REQUEST',
    });
  }

  const mappedMysqlError = err?.code ? MYSQL_ERROR_MAP[err.code] : null;
  if (mappedMysqlError) {
    return sendError(res, mappedMysqlError);
  }

  if (!env.isProduction) {
    console.error('[GlobalErrorHandler]', err);
  } else {
    console.error('[GlobalErrorHandler]', err?.message || 'Internal Server Error');
  }

  return sendError(res, {
    statusCode: 500,
    message: 'Terjadi kesalahan internal pada server',
    code: 'INTERNAL_SERVER_ERROR',
  });
}
