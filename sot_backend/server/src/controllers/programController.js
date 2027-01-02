import {
  createProgram,
  createProgramCategory,
  deleteProgram,
  deleteProgramCategory,
  getProgramDetail,
  listProgramCategories,
  listPrograms,
  updateProgram,
} from '../services/programService.js';
import { sendSuccess } from '../utils/responseHelper.js';

export async function getProgramCategories(req, res, next) {
  try {
    const categories = await listProgramCategories();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar kategori program berhasil diambil',
      data: categories,
      meta: { total: categories.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function postProgramCategory(req, res, next) {
  try {
    const created = await createProgramCategory(req.body, req.user.id);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Kategori program baru berhasil ditambahkan',
      data: created,
    });
  } catch (error) {
    return next(error);
  }
}

export async function removeProgramCategory(req, res, next) {
  try {
    const result = await deleteProgramCategory(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Kategori program berhasil dihapus',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getPrograms(req, res, next) {
  try {
    const programs = await listPrograms({
      category: req.query.category,
      status: req.query.status,
      q: req.query.q,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar program donasi berhasil diambil',
      data: programs,
      meta: { total: programs.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getProgramById(req, res, next) {
  try {
    const program = await getProgramDetail(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Detail program donasi berhasil diambil',
      data: program,
    });
  } catch (error) {
    return next(error);
  }
}

export async function postProgram(req, res, next) {
  try {
    const created = await createProgram(req.body, req.user.id);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Program donasi baru berhasil dibuat',
      data: created,
    });
  } catch (error) {
    return next(error);
  }
}

export async function putProgram(req, res, next) {
  try {
    const updated = await updateProgram(req.params.id, req.body, req.user.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data program donasi berhasil diperbarui',
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
}

export async function removeProgram(req, res, next) {
  try {
    const result = await deleteProgram(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Program donasi berhasil dihapus',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}
