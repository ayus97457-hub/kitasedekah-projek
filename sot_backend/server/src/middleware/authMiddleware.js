import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { findUserById } from '../repositories/userRepository.js';
import { AppError } from '../utils/appError.js';

/**
 * Memverifikasi Bearer JWT pada header Authorization dan memuat data pengurus aktif.
 */
export async function verifyToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new AppError(
        'Token autentikasi tidak ditemukan. Silakan login terlebih dahulu.',
        401,
        'UNAUTHORIZED'
      );
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Token autentikasi tidak valid.', 401, 'UNAUTHORIZED');
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwt.secret);
    } catch {
      throw new AppError(
        'Sesi login Anda tidak valid atau telah kedaluwarsa.',
        401,
        'UNAUTHORIZED'
      );
    }

    const user = await findUserById(decoded.id);
    if (!user) {
      throw new AppError(
        'Akun pengurus tidak ditemukan atau telah dihapus.',
        401,
        'UNAUTHORIZED'
      );
    }

    if (user.account_status !== 'Aktif') {
      throw new AppError(
        'Akun pengurus Anda sedang dinonaktifkan.',
        403,
        'FORBIDDEN'
      );
    }

    req.user = {
      id: user.id,
      name: user.full_name,
      email: user.email,
      role: user.user_role,
      status: user.account_status,
      avatar: user.avatar_url,
      phone: user.phone_number,
    };

    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Memverifikasi Bearer JWT secara opsional untuk endpoint publik yang menyesuaikan output admin.
 */
export async function optionalVerifyToken(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return next();
  }
  return verifyToken(req, res, (err) => {
    if (err) {
      req.user = null;
    }
    return next();
  });
}

/**
 * Middleware pembatasan hak akses berbasis peran (RBAC).
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(
        new AppError(
          'Autentikasi diperlukan untuk mengakses sumber daya ini.',
          401,
          'UNAUTHORIZED'
        )
      );
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Akses ditolak. Peran '${req.user.role}' tidak memiliki izin untuk fitur ini.`,
          403,
          'FORBIDDEN'
        )
      );
    }

    return next();
  };
}
