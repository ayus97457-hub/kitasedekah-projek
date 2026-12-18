import { AppError } from '../utils/appError.js';

/**
 * Memvalidasi daftar field wajib pada req.body.
 */
export function requireBodyFields(fields) {
  return (req, res, next) => {
    const missing = fields.filter((field) => {
      const value = req.body?.[field];
      return value === undefined || value === null || String(value).trim() === '';
    });

    if (missing.length > 0) {
      return next(
        new AppError(
          `Field wajib belum diisi: ${missing.join(', ')}`,
          400,
          'BAD_REQUEST',
          missing.map((field) => ({ field, message: 'Wajib diisi' }))
        )
      );
    }

    return next();
  };
}

/**
 * Memastikan nilai merupakan email yang valid secara sintaks.
 */
export function isValidEmail(email) {
  return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
