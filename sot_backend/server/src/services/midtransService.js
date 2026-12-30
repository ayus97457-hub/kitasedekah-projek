import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/appError.js';

const CHANNEL_PAYMENT_MAP = {
  qris: ['other_qris', 'gopay'],
  bca_va: ['bca_va'],
  mandiri_va: ['echannel'],
  bri_va: ['bri_va'],
  gopay: ['gopay', 'shopeepay'],
};

/**
 * Memvalidasi konsistensi seluruh konfigurasi Midtrans (Sandbox vs Production)
 * agar key SB-Mid-* tidak tercampur dengan key Production Mid-*.
 */
export function validateMidtransConfig({ throwOnError = true } = {}) {
  const { isProduction, serverKey, clientKey, secretKey, snapUrl, apiUrl } =
    env.midtrans;
  const errors = [];

  if (!isProduction) {
    if (serverKey && !serverKey.startsWith('SB-Mid-server-')) {
      errors.push(
        "MIDTRANS_IS_PRODUCTION=false (Sandbox), tetapi MIDTRANS_SERVER_KEY harus berawalan 'SB-Mid-server-'."
      );
    }
    if (clientKey && !clientKey.startsWith('SB-Mid-client-')) {
      errors.push(
        "MIDTRANS_IS_PRODUCTION=false (Sandbox), tetapi MIDTRANS_CLIENT_KEY harus berawalan 'SB-Mid-client-'."
      );
    }
    if (secretKey && !secretKey.startsWith('SB-Mid-')) {
      errors.push(
        "MIDTRANS_IS_PRODUCTION=false (Sandbox), tetapi MIDTRANS_SECRET_KEY menggunakan key Production (harus berawalan 'SB-Mid-' atau kosongkan)."
      );
    }
    if (!snapUrl.includes('sandbox.midtrans.com')) {
      errors.push(
        'MIDTRANS_IS_PRODUCTION=false (Sandbox), tetapi MIDTRANS_SNAP_URL tidak mengarah ke sandbox.midtrans.com.'
      );
    }
    if (!apiUrl.includes('sandbox.midtrans.com')) {
      errors.push(
        'MIDTRANS_IS_PRODUCTION=false (Sandbox), tetapi MIDTRANS_API_URL tidak mengarah ke sandbox.midtrans.com.'
      );
    }
  } else {
    if (serverKey && (!serverKey.startsWith('Mid-server-') || serverKey.startsWith('SB-'))) {
      errors.push(
        "MIDTRANS_IS_PRODUCTION=true (Production), tetapi MIDTRANS_SERVER_KEY harus berawalan 'Mid-server-' (bukan Sandbox 'SB-')."
      );
    }
    if (clientKey && (!clientKey.startsWith('Mid-client-') || clientKey.startsWith('SB-'))) {
      errors.push(
        "MIDTRANS_IS_PRODUCTION=true (Production), tetapi MIDTRANS_CLIENT_KEY harus berawalan 'Mid-client-' (bukan Sandbox 'SB-')."
      );
    }
    if (secretKey && secretKey.startsWith('SB-')) {
      errors.push(
        "MIDTRANS_IS_PRODUCTION=true (Production), tetapi MIDTRANS_SECRET_KEY masih menggunakan key Sandbox ('SB-')."
      );
    }
    if (snapUrl.includes('sandbox.midtrans.com')) {
      errors.push(
        'MIDTRANS_IS_PRODUCTION=true (Production), tetapi MIDTRANS_SNAP_URL masih mengarah ke sandbox.midtrans.com.'
      );
    }
    if (apiUrl.includes('sandbox.midtrans.com')) {
      errors.push(
        'MIDTRANS_IS_PRODUCTION=true (Production), tetapi MIDTRANS_API_URL masih mengarah ke sandbox.midtrans.com.'
      );
    }
  }

  const valid = errors.length === 0;
  if (!valid && throwOnError) {
    throw new AppError(
      `Konfigurasi Midtrans tidak konsisten: ${errors[0]}`,
      500,
      'MIDTRANS_CONFIG_MISMATCH',
      errors.map((message) => ({ message }))
    );
  }

  return { valid, errors };
}

export function isMidtransConfigured() {
  return Boolean(env.midtrans.serverKey);
}

function getBasicAuthHeader() {
  validateMidtransConfig({ throwOnError: true });
  if (!env.midtrans.serverKey) {
    throw new AppError(
      'MIDTRANS_SERVER_KEY belum dikonfigurasi pada server/.env',
      500,
      'MIDTRANS_NOT_CONFIGURED'
    );
  }
  const encoded = Buffer.from(`${env.midtrans.serverKey}:`).toString('base64');
  return `Basic ${encoded}`;
}

export function getPublicMidtransConfig() {
  validateMidtransConfig({ throwOnError: true });
  const mode = env.midtrans.isProduction ? 'production' : 'sandbox';
  const configured = isMidtransConfigured();
  const readyForPopup = configured && Boolean(env.midtrans.clientKey);

  return {
    configured,
    readyForPopup,
    mode,
    clientKey: env.midtrans.clientKey || null,
    snapScriptUrl: env.midtrans.isProduction
      ? 'https://app.midtrans.com/snap/snap.js'
      : 'https://app.sandbox.midtrans.com/snap/snap.js',
  };
}

/**
 * Membuat transaksi Midtrans Snap untuk mendapatkan snap token & redirect_url.
 */
export async function createSnapTransaction({
  orderId,
  amount,
  donorName,
  donorPhone,
  programId,
  programTitle,
  channelId,
}) {
  if (!isMidtransConfigured()) {
    return null;
  }

  const authHeader = getBasicAuthHeader();
  const grossAmount = Math.round(Number(amount));
  const payload = {
    transaction_details: {
      order_id: orderId,
      gross_amount: grossAmount,
    },
    customer_details: {
      first_name: String(donorName || 'Hamba Allah').slice(0, 80),
      ...(donorPhone && donorPhone !== '-' ? { phone: String(donorPhone).slice(0, 30) } : {}),
    },
    item_details: [
      {
        id: String(programId || 'DONASI').slice(0, 50),
        price: grossAmount,
        quantity: 1,
        name: String(programTitle || 'Sedekah KitaSedekah.id').slice(0, 50),
      },
    ],
  };

  if (channelId && CHANNEL_PAYMENT_MAP[channelId]) {
    payload.enabled_payments = CHANNEL_PAYMENT_MAP[channelId];
  }

  let response;
  try {
    response = await fetch(env.midtrans.snapUrl, {
      method: 'POST',
      headers: {
        Authorization: authHeader,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch (networkError) {
    throw new AppError(
      `Gagal menghubungi Midtrans Snap API: ${networkError.message}`,
      502,
      'MIDTRANS_NETWORK_ERROR'
    );
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.token) {
    throw new AppError(
      data?.error_messages?.join('; ') ||
        data?.status_message ||
        'Midtrans Snap menolak pembuatan transaksi',
      502,
      'MIDTRANS_SNAP_ERROR',
      [data]
    );
  }

  return {
    token: data.token,
    redirectUrl: data.redirect_url,
    mode: env.midtrans.isProduction ? 'production' : 'sandbox',
    clientKey: env.midtrans.clientKey || null,
  };
}

/**
 * Mengambil status transaksi langsung dari Midtrans Core API v2 (/v2/{order_id}/status).
 */
export async function getMidtransTransactionStatus(orderId) {
  const authHeader = getBasicAuthHeader();
  let response;
  try {
    response = await fetch(
      `${env.midtrans.apiUrl}/${encodeURIComponent(orderId)}/status`,
      {
        method: 'GET',
        headers: {
          Authorization: authHeader,
          Accept: 'application/json',
        },
      }
    );
  } catch (networkError) {
    throw new AppError(
      `Gagal menghubungi Midtrans Status API: ${networkError.message}`,
      502,
      'MIDTRANS_NETWORK_ERROR'
    );
  }

  const data = await response.json().catch(() => ({}));
  if (data.status_code === '404') {
    throw new AppError(
      `Transaksi '${orderId}' belum tercatat di Midtrans (silakan buat/buka Snap checkout terlebih dahulu)`,
      404,
      'MIDTRANS_TX_NOT_FOUND',
      [data]
    );
  }

  if (!response.ok && Number(data.status_code || 500) >= 400) {
    throw new AppError(
      data?.status_message || 'Gagal mengambil status transaksi dari Midtrans',
      502,
      'MIDTRANS_API_ERROR',
      [data]
    );
  }

  return data;
}

/**
 * Memverifikasi SHA-512 signature_key dari callback HTTP Notification Midtrans:
 * SHA512(order_id + status_code + gross_amount + ServerKey)
 */
export function verifyMidtransWebhookSignature(payload) {
  const { order_id, status_code, gross_amount, signature_key } = payload || {};
  if (!signature_key) {
    return { verified: false, skipped: true };
  }

  validateMidtransConfig({ throwOnError: true });

  if (!order_id || !status_code || gross_amount === undefined) {
    throw new AppError(
      'Payload signature Midtrans tidak lengkap (order_id, status_code, gross_amount wajib ada)',
      400,
      'BAD_REQUEST'
    );
  }

  const candidateKeys = [env.midtrans.serverKey, env.midtrans.secretKey].filter(
    Boolean
  );
  if (candidateKeys.length === 0) {
    return { verified: false, skipped: true };
  }

  const incomingSig = String(signature_key).trim().toLowerCase();
  const isValid = candidateKeys.some((key) => {
    const raw = `${order_id}${status_code}${gross_amount}${key}`;
    const expected = crypto.createHash('sha512').update(raw).digest('hex');
    if (expected.length !== incomingSig.length) return false;
    return crypto.timingSafeEqual(
      Buffer.from(expected, 'utf8'),
      Buffer.from(incomingSig, 'utf8')
    );
  });

  if (!isValid) {
    throw new AppError(
      'Signature webhook Midtrans tidak valid',
      401,
      'INVALID_SIGNATURE'
    );
  }

  return { verified: true, skipped: false };
}
