import {
  getFonnteDeviceStatus,
  listWhatsappLogs,
  sendWhatsappNotification,
} from '../services/whatsappService.js';
import { sendSuccess } from '../utils/responseHelper.js';

export async function postSendWhatsapp(req, res, next) {
  try {
    const result = await sendWhatsappNotification(req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Notifikasi WhatsApp resmi berhasil dikirim dan dicatat',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getWhatsappLogs(req, res, next) {
  try {
    const logs = await listWhatsappLogs(req.query.donationId || '');
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Riwayat pengiriman notifikasi WhatsApp berhasil diambil',
      data: logs,
      meta: { total: logs.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getWhatsappDeviceStatus(req, res, next) {
  try {
    const status = await getFonnteDeviceStatus();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Status perangkat Fonnte WhatsApp Gateway berhasil diambil',
      data: status,
    });
  } catch (error) {
    return next(error);
  }
}
