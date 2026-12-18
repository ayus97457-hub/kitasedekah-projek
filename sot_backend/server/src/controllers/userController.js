import {
  createUser,
  deleteUser,
  getDonorDetail,
  listDonors,
  listUsers,
  updateUser,
  updateUserStatus,
} from '../services/userService.js';
import { sendSuccess } from '../utils/responseHelper.js';

export async function getUsers(req, res, next) {
  try {
    const users = await listUsers(req.query.q || '');
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar pengurus berhasil diambil',
      data: users,
      meta: { total: users.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function postUser(req, res, next) {
  try {
    const created = await createUser(req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Akun pengurus baru berhasil ditambahkan',
      data: created,
    });
  } catch (error) {
    return next(error);
  }
}

export async function putUser(req, res, next) {
  try {
    const updated = await updateUser(req.params.id, req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data pengurus berhasil diperbarui',
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
}

export async function patchUserStatus(req, res, next) {
  try {
    const updated = await updateUserStatus(
      req.params.id,
      req.body?.status,
      req.user.id
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: `Status akun pengurus berhasil diubah menjadi ${updated.status}`,
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
}

export async function removeUser(req, res, next) {
  try {
    const result = await deleteUser(req.params.id, req.user.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Akun pengurus berhasil dihapus',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getDonors(req, res, next) {
  try {
    const donors = await listDonors(req.query.q || '');
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar donatur CRM berhasil diambil',
      data: donors,
      meta: { total: donors.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getDonorById(req, res, next) {
  try {
    const donor = await getDonorDetail(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Detail donatur berhasil diambil',
      data: donor,
    });
  } catch (error) {
    return next(error);
  }
}
