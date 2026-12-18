import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import {
  findAuthUserByEmail,
  findUserCredentialsById,
  updateUserPasswordHash,
} from '../repositories/authRepository.js';
import { findUserById } from '../repositories/userRepository.js';
import { AppError } from '../utils/appError.js';
import { mapUserDto } from './userService.js';

/**
 * Memverifikasi kredensial pengurus dan menerbitkan JWT Bearer token.
 */
export async function loginAdmin(email, password) {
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

  const payload = {
    id: user.id,
    email: user.email,
    role: user.user_role,
  };

  const token = jwt.sign(payload, env.jwt.secret, {
    expiresIn: env.jwt.expiresIn,
  });

  return {
    token,
    user: mapUserDto(user),
  };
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
 * Mengubah kata sandi pengurus aktif setelah memvalidasi kata sandi lama.
 */
export async function changeAuthenticatedPassword(userId, currentPassword, newPassword) {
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

  return { updated: true };
}
