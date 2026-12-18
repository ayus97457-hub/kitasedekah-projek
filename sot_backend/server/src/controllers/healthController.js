import { getHealthStatus } from '../services/healthService.js';
import { sendSuccess } from '../utils/responseHelper.js';

/**
 * Menangani GET /api/v1/health.
 */
export async function getHealth(req, res, next) {
  try {
    const healthData = await getHealthStatus();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Kitasedekah.id API Service is healthy',
      data: healthData,
      meta: null,
    });
  } catch (error) {
    return next(error);
  }
}
