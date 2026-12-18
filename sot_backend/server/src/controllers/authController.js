import {
  changeAuthenticatedPassword,
  getAuthenticatedProfile,
  loginAdmin,
} from '../services/authService.js';
import { sendSuccess } from '../utils/responseHelper.js';

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const data = await loginAdmin(email, password);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Login berhasil',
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
      newPassword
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
