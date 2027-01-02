import { env } from '../config/env.js';
import {
  extractTokenFromRequest,
  SESSION_COOKIE_NAME,
} from '../middleware/authMiddleware.js';
import {
  changeAuthenticatedPassword,
  getAuthenticatedProfile,
  loginAdmin,
  logoutAdmin,
} from '../services/authService.js';
import { sendSuccess } from '../utils/responseHelper.js';

function getSessionCookieOptions() {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.isProduction ? 'none' : 'lax',
    path: '/',
  };
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const data = await loginAdmin(email, password, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });

    res.cookie(SESSION_COOKIE_NAME, data.token, {
      ...getSessionCookieOptions(),
      maxAge: 24 * 60 * 60 * 1000,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Login berhasil',
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function logout(req, res, next) {
  try {
    const token = extractTokenFromRequest(req);
    const data = await logoutAdmin({
      sessionId: req.sessionId || null,
      token,
    });

    res.clearCookie(SESSION_COOKIE_NAME, getSessionCookieOptions());

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Logout berhasil dan sesi telah dicabut di server',
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getMe(req, res, next) {
  try {
    const profile = await getAuthenticatedProfile(req.user.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Profil pengurus berhasil diambil',
      data: profile,
    });
  } catch (error) {
    return next(error);
  }
}

export async function updatePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    const data = await changeAuthenticatedPassword(
      req.user.id,
      currentPassword,
      newPassword,
      req.sessionId || null
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Kata sandi berhasil diperbarui',
      data,
    });
  } catch (error) {
    return next(error);
  }
}
