import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import {
  findAuthUserByEmail,
  findUserCredentialsById,
  updateUserPasswordHash,
} from '../repositories/authRepository.js';
import {
  insertUserSession,
  revokeAllSessionsForUser,
  revokeSessionById,
} from '../repositories/sessionRepository.js';
import { findUserById } from '../repositories/userRepository.js';
import { AppError } from '../utils/appError.js';
import { mapUserDto } from './userService.js';

function toMysqlDateTime(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
    date.getSeconds()
  )}`;
}

/**
 * Memverifikasi kredensial pengurus, membuat sesi aktif di database,
 * dan menerbitkan JWT Bearer token dengan jti unik.
 */
export async function loginAdmin(email, password, meta = {}) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = await findAuthUserByEmail(normalizedEmail);

  if (!user) {
    throw new AppError('Email atau kata sandi salah', 401, 'UNAUTHORIZED');
  }

  const isPasswordValid = await bcrypt.compare(String(password || ''), user.password_hash);
  if (!isPasswordValid) {
    throw new AppError('Email atau kata sandi salah', 401, 'UNAUTHORIZED');
  }

  if (user.account_status !== 'Aktif') {
    throw new AppError(
      'Akun pengurus Anda sedang dinonaktifkan. Hubungi administrator.',
      403,
      'FORBIDDEN'
    );
  }

  const sessionId = crypto.randomUUID();
  const payload = {
    id: user.id,
    email: user.email,
    role: user.user_role,
  };

  const token = jwt.sign(payload, env.jwt.secret, {
    expiresIn: env.jwt.expiresIn,
    jwtid: sessionId,
  });

  const decoded = jwt.decode(token);
  const expiresDate = decoded?.exp
    ? new Date(decoded.exp * 1000)
    : new Date(Date.now() + 24 * 60 * 60 * 1000);

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  await insertUserSession({
    id: sessionId,
    userId: user.id,
    tokenHash,
    userAgent: meta.userAgent ? String(meta.userAgent).slice(0, 255) : null,
    ipAddress: meta.ipAddress ? String(meta.ipAddress).slice(0, 64) : null,
    expiresAt: toMysqlDateTime(expiresDate),
  });

  return {
    token,
    sessionId,
    expiresAt: expiresDate.toISOString(),
    user: mapUserDto(user),
  };
}

/**
 * Mencabut sesi/token pengurus di server saat logout.
 */
export async function logoutAdmin({ sessionId = null, token = null } = {}) {
  let targetSessionId = sessionId;

  if (!targetSessionId && token) {
    try {
      const decoded = jwt.verify(token, env.jwt.secret);
      targetSessionId = decoded?.jti || null;
    } catch {
      const decoded = jwt.decode(token);
      targetSessionId = decoded?.jti || null;
    }
  }

  let revoked = false;
  if (targetSessionId) {
    revoked = await revokeSessionById(targetSessionId);
  }

  return { loggedOut: true, revoked };
}

/**
 * Mengambil profil pengurus yang sedang terautentikasi.
 */
export async function getAuthenticatedProfile(userId) {
  const user = await findUserById(userId);
  if (!user) {
    throw new AppError('Akun pengurus tidak ditemukan', 404, 'NOT_FOUND');
  }
  return mapUserDto(user);
}

/**
 * Mengubah kata sandi pengurus aktif setelah memvalidasi kata sandi lama,
 * serta mencabut sesi lain milik akun tersebut.
 */
export async function changeAuthenticatedPassword(
  userId,
  currentPassword,
  newPassword,
  currentSessionId = null
) {
  if (!newPassword || String(newPassword).length < 6) {
    throw new AppError(
      'Kata sandi baru minimal harus 6 karakter',
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const creds = await findUserCredentialsById(userId);
  if (!creds) {
    throw new AppError('Akun pengurus tidak ditemukan', 404, 'NOT_FOUND');
  }

  const matches = await bcrypt.compare(String(currentPassword || ''), creds.password_hash);
  if (!matches) {
    throw new AppError('Kata sandi saat ini tidak sesuai', 400, 'BAD_REQUEST');
  }

  const hashedPassword = await bcrypt.hash(String(newPassword), 10);
  await updateUserPasswordHash(userId, hashedPassword);
  await revokeAllSessionsForUser(userId, currentSessionId);

  return { updated: true };
}
