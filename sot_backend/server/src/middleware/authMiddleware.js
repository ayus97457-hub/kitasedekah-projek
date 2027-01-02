import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { findActiveSessionById } from '../repositories/sessionRepository.js';
import { findUserById } from '../repositories/userRepository.js';
import { AppError } from '../utils/appError.js';
import { setNoCacheHeaders } from './cacheMiddleware.js';

export const SESSION_COOKIE_NAME = 'ks_session';

const ROLE_ALIASES = {
  super_admin: 'super_admin',
  'super admin': 'super_admin',
  superadmin: 'super_admin',
  admin_sedekah: 'admin_sedekah',
  'admin sedekah': 'admin_sedekah',
  admin_konten: 'admin_konten',
  'admin konten': 'admin_konten',
};

/**
 * Menormalkan nama role ('Super Admin'/'super_admin', 'Admin Sedekah'/'admin_sedekah', dll.)
 * agar konsisten untuk pengecekan RBAC.
 */
export function normalizeRole(role) {
  if (!role || typeof role !== 'string') return '';
  const key = role.trim().toLowerCase().replace(/[\s-]+/g, '_');
  return ROLE_ALIASES[key] || ROLE_ALIASES[role.trim().toLowerCase()] || key;
}

/**
 * Membaca nilai cookie tertentu dari header Cookie tanpa dependency eksternal.
 */
export function parseCookieHeader(cookieHeader, cookieName) {
  if (!cookieHeader || typeof cookieHeader !== 'string') return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const name = pair.slice(0, idx).trim();
    if (name === cookieName) {
      return decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return null;
}

/**
 * Mengekstrak token sesi dari header Authorization Bearer atau cookie HttpOnly ks_session.
 */
export function extractTokenFromRequest(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookieToken = parseCookieHeader(req.headers.cookie, SESSION_COOKIE_NAME);
  return cookieToken || null;
}

/**
 * Memverifikasi Bearer JWT / Cookie sesi, memeriksa status aktif pada tabel user_sessions,
 * serta menyisipkan header anti-cache pada seluruh endpoint privat.
 */
export async function verifyToken(req, res, next) {
  setNoCacheHeaders(res);
  try {
    const token = extractTokenFromRequest(req);
    if (!token) {
      throw new AppError(
        'Token autentikasi tidak ditemukan. Silakan login terlebih dahulu.',
        401,
        'UNAUTHORIZED'
      );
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

    if (!decoded?.jti) {
      throw new AppError(
        'Sesi login tidak memiliki ID sesi yang sah. Silakan login kembali.',
        401,
        'UNAUTHORIZED'
      );
    }

    const activeSession = await findActiveSessionById(decoded.jti);
    if (!activeSession || activeSession.user_id !== decoded.id) {
      throw new AppError(
        'Sesi login Anda telah berakhir atau dicabut. Silakan login kembali.',
        401,
        'UNAUTHORIZED'
      );
    }

    const incomingHash = crypto.createHash('sha256').update(token).digest('hex');
    if (activeSession.token_hash !== incomingHash) {
      throw new AppError(
        'Token sesi tidak cocok atau telah digantikan. Silakan login kembali.',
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

    req.sessionId = decoded.jti;
    req.token = token;
    req.user = {
      id: user.id,
      name: user.full_name,
      email: user.email,
      role: user.user_role,
      normalizedRole: normalizeRole(user.user_role),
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
 * Memverifikasi sesi secara opsional untuk endpoint publik yang menyesuaikan output admin.
 */
export async function optionalVerifyToken(req, res, next) {
  const token = extractTokenFromRequest(req);
  if (!token) {
    return next();
  }
  return verifyToken(req, res, (err) => {
    if (err) {
      req.user = null;
      req.sessionId = null;
    }
    return next();
  });
}

/**
 * Middleware pembatasan hak akses berbasis peran (RBAC) dengan normalisasi role.
 */
export function requireRole(...allowedRoles) {
  const normalizedAllowed = allowedRoles.map(normalizeRole);
  return (req, res, next) => {
    setNoCacheHeaders(res);
    if (!req.user) {
      return next(
        new AppError(
          'Autentikasi diperlukan untuk mengakses sumber daya ini.',
          401,
          'UNAUTHORIZED'
        )
      );
    }

    const userNormalizedRole =
      req.user.normalizedRole || normalizeRole(req.user.role);
    if (!normalizedAllowed.includes(userNormalizedRole)) {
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
