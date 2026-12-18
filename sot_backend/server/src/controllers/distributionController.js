import {
  createDistribution,
  deleteDistribution,
  getDistributionDetail,
  getFinancialReport,
  listDistributions,
  updateDistribution,
} from '../services/distributionService.js';
import { sendSuccess } from '../utils/responseHelper.js';

export async function getDistributions(req, res, next) {
  try {
    const result = await listDistributions({
      programId: req.query.programId,
      category: req.query.category,
      q: req.query.q,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar penyaluran dana berhasil diambil',
      data: result.items,
      meta: result.meta,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getDistributionById(req, res, next) {
  try {
    const detail = await getDistributionDetail(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Detail berita acara penyaluran (BAST) berhasil diambil',
      data: detail,
    });
  } catch (error) {
    return next(error);
  }
}

export async function postDistribution(req, res, next) {
  try {
    const created = await createDistribution(req.body, req.user.id);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Catatan penyaluran dana & nomor BAST berhasil dibuat',
      data: created,
    });
  } catch (error) {
    return next(error);
  }
}

export async function putDistribution(req, res, next) {
  try {
    const updated = await updateDistribution(req.params.id, req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Catatan penyaluran dana berhasil diperbarui',
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
}

export async function removeDistribution(req, res, next) {
  try {
    const result = await deleteDistribution(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Catatan penyaluran dana berhasil dihapus',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function fetchFinancialReport(req, res, next) {
  try {
    const report = await getFinancialReport();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Laporan akuntabilitas keuangan berhasil diambil',
      data: report,
    });
  } catch (error) {
    return next(error);
  }
}
