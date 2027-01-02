import {
  getContentDashboard,
  getCrossAdminReport,
  getExecutiveAnalytics,
  getFinanceDashboard,
  getPublicOverview,
} from '../services/dashboardService.js';
import { sendSuccess } from '../utils/responseHelper.js';

export async function fetchFinanceDashboard(req, res, next) {
  try {
    const data = await getFinanceDashboard();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data dashboard keuangan berhasil diambil',
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function fetchContentDashboard(req, res, next) {
  try {
    const data = await getContentDashboard();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data dashboard konten berhasil diambil',
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function fetchExecutiveAnalytics(req, res, next) {
  try {
    const data = await getExecutiveAnalytics();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data analitik eksekutif berhasil diambil',
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function fetchPublicOverview(req, res, next) {
  try {
    const data = await getPublicOverview();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data ringkasan publik berhasil diambil',
      data,
    });
  } catch (error) {
    return next(error);
  }
}

export async function fetchCrossAdminReport(req, res, next) {
  try {
    const data = await getCrossAdminReport();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Laporan lintas admin berhasil diambil',
      data,
    });
  } catch (error) {
    return next(error);
  }
}
