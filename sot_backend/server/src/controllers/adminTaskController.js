import {
  createAdminTask,
  deleteAdminTask,
  listAdminTasks,
  updateAdminTask,
} from '../services/adminTaskService.js';
import { sendSuccess } from '../utils/responseHelper.js';

export async function getAdminTasks(req, res, next) {
  try {
    const tasks = await listAdminTasks({
      status: req.query.status,
      priority: req.query.priority,
      assignedRole: req.query.assignedRole,
      q: req.query.q,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar laporan dan tugas admin berhasil diambil',
      data: tasks,
      meta: { total: tasks.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function postAdminTask(req, res, next) {
  try {
    const created = await createAdminTask(req.body, req.user.id);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Tugas admin baru berhasil dibuat',
      data: created,
    });
  } catch (error) {
    return next(error);
  }
}

export async function putAdminTask(req, res, next) {
  try {
    const updated = await updateAdminTask(req.params.id, req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Tugas/laporan admin berhasil diperbarui',
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
}

export async function removeAdminTask(req, res, next) {
  try {
    const result = await deleteAdminTask(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Tugas admin berhasil dihapus',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}
