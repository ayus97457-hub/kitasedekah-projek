import { withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import {
  findDonationById,
  markDonationWaNotified,
} from '../repositories/donationRepository.js';
import {
  findAllWhatsappLogs,
  insertWhatsappLog,
} from '../repositories/logRepository.js';
import { AppError } from '../utils/appError.js';

const VALID_TEMPLATES = ['receipt', 'reminder', 'distribution'];

function normalizeTargetPhone(rawPhone) {
  return String(rawPhone || '').replace(/[^0-9]/g, '');
}

async function dispatchToFonnte(targetPhone, message) {
  const body = new URLSearchParams({
    target: targetPhone,
    message,
    countryCode: env.fonnte.countryCode || '62',
  });

  let response;
  try {
    response = await fetch(env.fonnte.apiUrl, {
      method: 'POST',
      headers: {
        Authorization: env.fonnte.token,
      },
      body,
    });
  } catch (networkError) {
    throw new AppError(
      `Gagal menghubungi server Fonnte API: ${networkError.message}`,
      502,
      'FONNTE_NETWORK_ERROR'
    );
  }

  const rawText = await response.text();
  let parsed = null;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = { status: false, detail: rawText };
  }

  return {
    ok: response.ok && Boolean(parsed?.status),
    httpStatus: response.status,
    data: parsed,
  };
}

/**
 * Mengirim notifikasi WhatsApp resmi via Fonnte API (atau Sandbox jika token kosong)
 * dan mencatat log ke whatsapp_logs serta menandai wa_notified = 1 secara atomik.
 */
export async function sendWhatsappNotification(payload) {
  const donationId = payload.donationId ? String(payload.donationId).trim() : null;
  const phone = String(payload.phone || '').trim();
  const templateType = payload.templateType || 'receipt';
  const message = String(payload.message || '').trim();

  if (!phone || !message) {
    throw new AppError(
      'Nomor telepon penerima dan isi pesan WhatsApp wajib diisi',
      400,
      'BAD_REQUEST'
    );
  }

  const normalizedPhone = normalizeTargetPhone(phone);
  if (!normalizedPhone || normalizedPhone.length < 8) {
    throw new AppError(
      'Format nomor WhatsApp penerima tidak valid',
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  if (!VALID_TEMPLATES.includes(templateType)) {
    throw new AppError(
      `Tipe template harus salah satu dari: ${VALID_TEMPLATES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  if (donationId) {
    const donation = await findDonationById(donationId);
    if (!donation) {
      throw new AppError(
        `Transaksi donasi ${donationId} tidak ditemukan`,
        404,
        'NOT_FOUND'
      );
    }
  }

  const hasLiveToken = Boolean(env.fonnte.token);
  let gatewayProvider = 'Fonnte API Sandbox';
  let fonnteResponse = {
    status: true,
    detail: 'Delivered to sandbox queue',
  };

  if (hasLiveToken) {
    gatewayProvider = 'Fonnte API';
    const dispatch = await dispatchToFonnte(normalizedPhone, message);
    fonnteResponse = dispatch.data;

    if (!dispatch.ok) {
      await insertWhatsappLog(null, {
        donation_id: donationId,
        recipient_phone: phone,
        template_type: templateType,
        message_body: message,
        delivery_status: 'Failed',
        gateway_provider: gatewayProvider,
        response_payload: JSON.stringify(fonnteResponse),
      });

      throw new AppError(
        fonnteResponse?.reason ||
          fonnteResponse?.detail ||
          'Fonnte API menolak pengiriman pesan WhatsApp',
        502,
        'FONNTE_GATEWAY_ERROR',
        [fonnteResponse]
      );
    }
  }

  const logId = await withTransaction(async (conn) => {
    const insertedId = await insertWhatsappLog(conn, {
      donation_id: donationId,
      recipient_phone: phone,
      template_type: templateType,
      message_body: message,
      delivery_status: 'Sent',
      gateway_provider: gatewayProvider,
      response_payload: JSON.stringify(fonnteResponse),
    });

    if (donationId) {
      await markDonationWaNotified(conn, donationId);
    }

    return insertedId;
  });

  return {
    logId,
    donationId,
    recipientPhone: phone,
    targetPhone: normalizedPhone,
    templateType,
    deliveryStatus: 'Sent',
    gatewayProvider,
    fonnteResponse,
  };
}

/**
 * Memeriksa status device Fonnte yang terhubung menggunakan FONNTE_TOKEN.
 */
export async function getFonnteDeviceStatus() {
  if (!env.fonnte.token) {
    return {
      configured: false,
      mode: 'sandbox',
      message: 'FONNTE_TOKEN belum dikonfigurasi pada server/.env',
    };
  }

  let response;
  try {
    response = await fetch(env.fonnte.deviceUrl, {
      method: 'POST',
      headers: {
        Authorization: env.fonnte.token,
      },
    });
  } catch (networkError) {
    throw new AppError(
      `Gagal menghubungi Fonnte device API: ${networkError.message}`,
      502,
      'FONNTE_NETWORK_ERROR'
    );
  }

  const data = await response.json().catch(() => ({}));
  return {
    configured: true,
    mode: 'live',
    httpStatus: response.status,
    device: data,
  };
}

export async function listWhatsappLogs(donationId = '') {
  const rows = await findAllWhatsappLogs(donationId);
  return rows.map((log) => ({
    id: log.id,
    donationId: log.donation_id,
    recipientPhone: log.recipient_phone,
    templateType: log.template_type,
    messageBody: log.message_body,
    deliveryStatus: log.delivery_status,
    gatewayProvider: log.gateway_provider,
    responsePayload: log.response_payload,
    sentAt: log.sent_at,
  }));
}
