import { withTransaction } from '../config/db.js';
import {
  findAllConfigs,
  findPaymentChannelById,
} from '../repositories/contentRepository.js';
import {
  deleteDonationById,
  findAllDonations,
  findDonationById,
  findDonationByIdForUpdate,
  findDonationByOrderOrRefForUpdate,
  findLastDonationId,
  insertDonation,
  trackDonationsQuery,
  updateDonationById,
  updateDonationStatusTx,
} from '../repositories/donationRepository.js';
import {
  findDonorByPhoneOrName,
  findLastDonorId,
  incrementDonorStats,
  insertDonor,
} from '../repositories/donorRepository.js';
import {
  findAllWebhookLogs,
  findLastWebhookLogId,
  insertWebhookLog,
} from '../repositories/logRepository.js';
import {
  findProgramById,
  incrementProgramCollected,
} from '../repositories/programRepository.js';
import {
  createSnapTransaction,
  getMidtransTransactionStatus,
  getPublicMidtransConfig,
  isMidtransConfigured,
  verifyMidtransWebhookSignature,
} from './midtransService.js';
import { AppError } from '../utils/appError.js';
import {
  formatPrefixedSequence,
  generateGatewayRef,
  generateWebhookEventId,
} from '../utils/idGenerator.js';

const MIN_DONATION_AMOUNT = 10000;

function toMysqlDateTime(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
    date.getSeconds()
  )}`;
}

function buildPaymentInstruction(donation, expiryMinutes = 15) {
  const channel = donation.channel_id || 'qris';
  const suffix = String(donation.id || '00000').replace(/\D/g, '').padStart(6, '0');
  const instructions = {
    qris: {
      type: 'QRIS',
      code: `00020101021226620014ID.CO.KITASEDEKAH.WWW0215${donation.gateway_ref || suffix}`,
      label: 'Scan QRIS Dinamis via e-Wallet / Mobile Banking',
    },
    bca_va: {
      type: 'Virtual Account BCA',
      code: `39010812${suffix}`,
      label: 'Transfer ke Nomor BCA Virtual Account',
    },
    mandiri_va: {
      type: 'Virtual Account Mandiri',
      code: `88908081${suffix}`,
      label: 'Transfer ke Nomor Mandiri Virtual Account',
    },
    bri_va: {
      type: 'Virtual Account BRI',
      code: `88810081${suffix}`,
      label: 'Transfer ke Nomor BRI Virtual Account',
    },
    gopay: {
      type: 'E-Wallet Direct',
      code: `GPY-${donation.id}-${suffix.slice(-4)}`,
      label: 'Konfirmasi pembayaran melalui aplikasi GoPay / ShopeePay',
    },
  };

  return {
    ...(instructions[channel] || {
      type: donation.payment_method,
      code: donation.gateway_ref || donation.id,
      label: 'Instruksi pembayaran manual/sekretariat',
    }),
    expiryMinutes,
  };
}

export function mapDonationDto(row) {
  if (!row) return null;
  const isAnonymous = Boolean(row.is_anonymous);
  return {
    id: row.id,
    donor: isAnonymous ? 'Hamba Allah' : row.donor_name,
    rawDonorName: row.donor_name,
    phone: row.donor_phone || '-',
    programId: row.program_id,
    program: row.program_title || '-',
    programCategory: row.program_category || null,
    donorId: row.donor_id || null,
    amount: Number(row.amount || 0),
    method: row.payment_method,
    channel: row.channel_id,
    gatewayRef: row.gateway_ref,
    gatewayStatus: row.gateway_status,
    status: row.donation_status,
    waNotified: Boolean(row.wa_notified),
    rejectionReason: row.rejection_reason || null,
    proofImage: row.proof_image_url || null,
    notes: row.notes_text || '',
    verifiedBy: row.verified_by || null,
    verifiedAt: row.verified_at || null,
    date: row.transaction_date,
  };
}

async function resolveOrCreateDonor(conn, { isAnonymous, donorName, donorPhone }) {
  if (isAnonymous) {
    return null;
  }

  const existing = await findDonorByPhoneOrName(conn, donorPhone, donorName);
  if (existing) {
    return existing.id;
  }

  const lastDonorId = await findLastDonorId(conn);
  const newDonorId = formatPrefixedSequence('DON', lastDonorId, 3);
  const joinedDate = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  await insertDonor(conn, {
    id: newDonorId,
    full_name: donorName,
    phone_number: donorPhone || null,
    joined_date: joinedDate,
    bio_text: 'Donatur langsung melalui platform Kitasedekah.id (tanpa login).',
    total_donated: 0,
    donations_count: 0,
  });

  return newDonorId;
}

/**
 * Membuat transaksi donasi publik baru (status awal: Menunggu).
 */
export async function createPublicDonation(payload) {
  const programId = String(payload.programId || '').trim();
  const amount = Number(payload.amount);
  const isAnonymous = Boolean(payload.isAnonymous);
  const donorName = isAnonymous
    ? 'Hamba Allah'
    : String(payload.donorName || '').trim();
  const donorPhone = String(payload.donorPhone || '').trim();
  const rawChannel = payload.channel ? String(payload.channel).trim() : '';
  const useAllSnapChannels =
    !rawChannel ||
    ['midtrans', 'midtrans_snap', 'snap', 'all'].includes(
      rawChannel.toLowerCase()
    );
  const channelId = useAllSnapChannels ? null : rawChannel;
  const notes = String(payload.notes || '').trim();

  if (!programId) {
    throw new AppError('Program donasi wajib dipilih', 400, 'BAD_REQUEST');
  }
  if (!isAnonymous && !donorName) {
    throw new AppError(
      'Nama donatur wajib diisi jika tidak berdonasi sebagai Hamba Allah',
      400,
      'BAD_REQUEST'
    );
  }
  if (Number.isNaN(amount) || amount < MIN_DONATION_AMOUNT) {
    throw new AppError(
      `Nominal sedekah minimal Rp ${MIN_DONATION_AMOUNT.toLocaleString('id-ID')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const [program, channel, configs] = await Promise.all([
    findProgramById(programId),
    channelId ? findPaymentChannelById(channelId) : Promise.resolve(null),
    findAllConfigs(),
  ]);

  if (!program) {
    throw new AppError(`Program ${programId} tidak ditemukan`, 404, 'NOT_FOUND');
  }
  if (program.program_status !== 'Aktif') {
    throw new AppError(
      `Program '${program.title}' saat ini berstatus '${program.program_status}' dan tidak menerima donasi baru`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }
  if (channelId && (!channel || channel.channel_status !== 'Online')) {
    throw new AppError(
      `Kanal pembayaran '${channelId}' tidak tersedia atau sedang offline`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const expiryConfig = configs.find((c) => c.config_key === 'payment_expiry_minutes');
  const expiryMinutes = Number(expiryConfig?.config_value || 15);
  const paymentMethodLabel = channel
    ? channel.channel_name
    : String(payload.method || 'Midtrans Snap').trim() || 'Midtrans Snap';

  const created = await withTransaction(async (conn) => {
    const donorId = await resolveOrCreateDonor(conn, {
      isAnonymous,
      donorName,
      donorPhone,
    });

    const lastDonationId = await findLastDonationId(conn);
    const newDonationId = formatPrefixedSequence('KS', lastDonationId, 5);
    const gatewayRef = generateGatewayRef(channel ? channel.id : 'snap');

    return insertDonation(conn, {
      id: newDonationId,
      program_id: program.id,
      donor_id: donorId,
      donor_name: donorName,
      donor_phone: donorPhone || null,
      is_anonymous: isAnonymous,
      wa_notified: false,
      amount,
      transaction_date: toMysqlDateTime(),
      payment_method: paymentMethodLabel,
      channel_id: channel ? channel.id : null,
      gateway_ref: gatewayRef,
      gateway_status: 'Pending',
      donation_status: 'Menunggu',
      notes_text: notes || null,
    });
  });

  const dto = mapDonationDto(created);
  let midtrans = null;
  let midtransError = null;

  if (isMidtransConfigured() && payload.skipGateway !== true) {
    try {
      midtrans = await createSnapTransaction({
        orderId: created.id,
        amount,
        donorName,
        donorPhone,
        programId: program.id,
        programTitle: program.title,
        channelId: channel ? channel.id : null,
      });
    } catch (err) {
      midtransError = err.message;
    }
  }

  return {
    ...dto,
    paymentInstruction: buildPaymentInstruction(created, expiryMinutes),
    midtrans,
    ...(midtransError ? { midtransError } : {}),
  };
}

/**
 * Membuat / menyegarkan token Midtrans Snap untuk transaksi berstatus Menunggu.
 */
export async function createMidtransSnapForDonation(id) {
  const donation = await findDonationById(id);
  if (!donation) {
    throw new AppError(`Transaksi donasi ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }
  if (donation.donation_status !== 'Menunggu') {
    throw new AppError(
      `Transaksi ${id} sudah berstatus '${donation.donation_status}' dan tidak dapat dibayar ulang`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  try {
    return await createSnapTransaction({
      orderId: donation.id,
      amount: Number(donation.amount),
      donorName: donation.is_anonymous ? 'Hamba Allah' : donation.donor_name,
      donorPhone: donation.donor_phone,
      programId: donation.program_id,
      programTitle: donation.program_title,
      channelId: donation.channel_id,
    });
  } catch (err) {
    if (String(err.message || '').toLowerCase().includes('order_id')) {
      return createSnapTransaction({
        orderId: `${donation.id}-R${Date.now().toString().slice(-6)}`,
        amount: Number(donation.amount),
        donorName: donation.is_anonymous ? 'Hamba Allah' : donation.donor_name,
        donorPhone: donation.donor_phone,
        programId: donation.program_id,
        programTitle: donation.program_title,
        channelId: donation.channel_id,
      });
    }
    throw err;
  }
}

/**
 * Sinkronisasi status transaksi langsung dari Midtrans Core API v2.
 */
export async function syncMidtransTransactionStatus(id) {
  const donation = await findDonationById(id);
  if (!donation) {
    throw new AppError(`Transaksi donasi ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  const midtransStatus = await getMidtransTransactionStatus(donation.id);
  const synced = await handleGatewayWebhook(midtransStatus, {
    skipSignatureCheck: true,
  });

  return {
    ...synced,
    midtransStatus,
  };
}

export function fetchPublicMidtransConfig() {
  return getPublicMidtransConfig();
}

/**
 * Mencatat donasi manual/offline oleh Admin Sedekah (langsung Terverifikasi secara atomik).
 */
export async function createManualDonation(payload, adminUserId) {
  const programId = String(payload.programId || '').trim();
  const amount = Number(payload.amount);
  const isAnonymous = Boolean(payload.isAnonymous);
  const donorName = isAnonymous
    ? 'Hamba Allah'
    : String(payload.donorName || '').trim();
  const donorPhone = String(payload.donorPhone || '').trim();
  const channelId = payload.channel ? String(payload.channel).trim() : null;
  const paymentMethod = String(payload.method || 'Tunai Sekretariat').trim();
  const notes = String(payload.notes || '').trim();

  if (!programId) {
    throw new AppError('Program donasi wajib dipilih', 400, 'BAD_REQUEST');
  }
  if (!isAnonymous && !donorName) {
    throw new AppError('Nama donatur wajib diisi', 400, 'BAD_REQUEST');
  }
  if (Number.isNaN(amount) || amount < 1000) {
    throw new AppError(
      'Nominal pencatatan donasi manual minimal Rp 1.000',
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const program = await findProgramById(programId);
  if (!program) {
    throw new AppError(`Program ${programId} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  let resolvedMethod = paymentMethod;
  if (channelId) {
    const ch = await findPaymentChannelById(channelId);
    if (!ch) {
      throw new AppError(`Kanal pembayaran '${channelId}' tidak ditemukan`, 404, 'NOT_FOUND');
    }
    resolvedMethod = ch.channel_name;
  }

  const created = await withTransaction(async (conn) => {
    const donorId = await resolveOrCreateDonor(conn, {
      isAnonymous,
      donorName,
      donorPhone,
    });

    const lastDonationId = await findLastDonationId(conn);
    const newDonationId = formatPrefixedSequence('KS', lastDonationId, 5);
    const gatewayRef = generateGatewayRef('manual');
    const nowSql = toMysqlDateTime();

    const inserted = await insertDonation(conn, {
      id: newDonationId,
      program_id: program.id,
      donor_id: donorId,
      donor_name: donorName,
      donor_phone: donorPhone || null,
      is_anonymous: isAnonymous,
      wa_notified: false,
      amount,
      transaction_date: nowSql,
      payment_method: resolvedMethod,
      channel_id: channelId,
      gateway_ref: gatewayRef,
      gateway_status: 'Manual',
      donation_status: 'Terverifikasi',
      notes_text: notes || 'Donasi manual/offline sekretariat',
      verified_by: adminUserId,
      verified_at: nowSql,
    });

    await incrementProgramCollected(conn, program.id, amount);
    if (donorId) {
      await incrementDonorStats(conn, donorId, amount);
    }

    return inserted;
  });

  return mapDonationDto(created);
}

/**
 * Pelacakan status donasi publik berdasarkan ID, nama, atau nomor telepon.
 */
export async function trackPublicDonations(query) {
  if (!query || String(query).trim() === '') {
    throw new AppError(
      'Masukkan ID transaksi, nama donatur, atau nomor telepon untuk melacak donasi',
      400,
      'BAD_REQUEST'
    );
  }

  const rows = await trackDonationsQuery(String(query));
  return rows.map(mapDonationDto);
}

/**
 * Mengambil nota sedekah digital resmi beserta metadata legalitas Yayasan Pesantren.
 */
export async function getDonationInvoice(id) {
  const [donation, configs] = await Promise.all([
    findDonationById(id),
    findAllConfigs(),
  ]);

  if (!donation) {
    throw new AppError(`Transaksi donasi ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  const orgMeta = {};
  for (const cfg of configs) {
    if (cfg.config_group === 'organization') {
      orgMeta[cfg.config_key] = cfg.config_value;
    }
  }

  return {
    ...mapDonationDto(donation),
    organization: orgMeta,
  };
}

/**
 * Memproses perubahan status transaksi menuju Terverifikasi atau Ditolak secara atomik.
 */
async function settleOrRejectDonationTx(
  conn,
  donation,
  { targetStatus, gatewayStatus, rejectionReason, verifiedBy, eventName, webhookPayload }
) {
  const nowSql = toMysqlDateTime();

  const updated = await updateDonationStatusTx(conn, donation.id, {
    donation_status: targetStatus,
    gateway_status: gatewayStatus,
    rejection_reason: targetStatus === 'Ditolak' ? rejectionReason : null,
    verified_by: verifiedBy || null,
    verified_at: nowSql,
  });

  if (targetStatus === 'Terverifikasi') {
    await incrementProgramCollected(conn, donation.program_id, Number(donation.amount));
    if (donation.donor_id) {
      await incrementDonorStats(conn, donation.donor_id, Number(donation.amount));
    }
  }

  if (eventName) {
    const lastEvtId = await findLastWebhookLogId(conn);
    const evtId = generateWebhookEventId(lastEvtId);
    await insertWebhookLog(conn, {
      id: evtId,
      donation_id: donation.id,
      event_name: eventName,
      gateway_ref: donation.gateway_ref || donation.id,
      payment_method: donation.payment_method,
      amount: Number(donation.amount),
      http_status_code: 200,
      payload_json: webhookPayload,
    });
  }

  return updated;
}

/**
 * Simulator pembayaran Sandbox dari halaman publik /bayar/:trxId.
 */
export async function simulateSandboxPayment(id, action) {
  if (!['settlement', 'expired'].includes(action)) {
    throw new AppError(
      "Parameter action simulasi harus bernilai 'settlement' atau 'expired'",
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const result = await withTransaction(async (conn) => {
    const donation = await findDonationByIdForUpdate(conn, id);
    if (!donation) {
      throw new AppError(`Transaksi donasi ${id} tidak ditemukan`, 404, 'NOT_FOUND');
    }

    if (donation.donation_status !== 'Menunggu') {
      throw new AppError(
        `Transaksi ${id} sudah berstatus '${donation.donation_status}' dan tidak dapat disimulasikan ulang`,
        422,
        'UNPROCESSABLE_ENTITY'
      );
    }

    const isSettlement = action === 'settlement';
    return settleOrRejectDonationTx(conn, donation, {
      targetStatus: isSettlement ? 'Terverifikasi' : 'Ditolak',
      gatewayStatus: isSettlement ? 'Settlement' : 'Expired',
      rejectionReason: isSettlement ? null : 'Waktu pembayaran kedaluwarsa (Sandbox)',
      verifiedBy: null,
      eventName: isSettlement ? 'payment.settled' : 'payment.expired',
      webhookPayload: {
        order_id: donation.id,
        transaction_status: isSettlement ? 'settlement' : 'expire',
        payment_type: donation.channel_id || 'qris',
        gross_amount: Number(donation.amount).toFixed(2),
        source: 'sandbox_simulator',
      },
    });
  });

  return mapDonationDto(result);
}

/**
 * Handler callback server-to-server Payment Gateway (Midtrans Webhook) yang idempoten
 * serta memvalidasi SHA-512 signature_key jika dikirim oleh Midtrans.
 */
export async function handleGatewayWebhook(payload, options = {}) {
  if (!options.skipSignatureCheck) {
    verifyMidtransWebhookSignature(payload);
  }

  const rawOrderId = String(payload.order_id || '').trim();
  const normalizedOrderId = rawOrderId.replace(/-R\d+$/, '');
  const txStatus = String(payload.transaction_status || '').trim().toLowerCase();
  const fraudStatus = String(payload.fraud_status || '').trim().toLowerCase();
  const gatewayRef = payload.gateway_ref ? String(payload.gateway_ref).trim() : null;

  if (!rawOrderId || !txStatus) {
    throw new AppError(
      'Payload webhook tidak lengkap: order_id dan transaction_status wajib ada',
      400,
      'BAD_REQUEST'
    );
  }

  const result = await withTransaction(async (conn) => {
    let donation = await findDonationByOrderOrRefForUpdate(conn, rawOrderId, gatewayRef);
    if (!donation && normalizedOrderId !== rawOrderId) {
      donation = await findDonationByOrderOrRefForUpdate(
        conn,
        normalizedOrderId,
        gatewayRef
      );
    }
    if (!donation) {
      throw new AppError(
        `Transaksi dengan order_id '${rawOrderId}' tidak ditemukan`,
        404,
        'NOT_FOUND'
      );
    }

    const isSuccessEvent =
      txStatus === 'settlement' ||
      (txStatus === 'capture' && fraudStatus !== 'challenge');
    const isFailEvent = ['expire', 'deny', 'cancel'].includes(txStatus);

    if (!isSuccessEvent && !isFailEvent) {
      return { donation, idempotent: true, ignored: true };
    }

    // Idempotensi: jika transaksi sudah tidak Menunggu, jangan tambah saldo program lagi
    if (donation.donation_status !== 'Menunggu') {
      const lastEvtId = await findLastWebhookLogId(conn);
      await insertWebhookLog(conn, {
        id: generateWebhookEventId(lastEvtId),
        donation_id: donation.id,
        event_name: `payment.${txStatus}.duplicate`,
        gateway_ref: donation.gateway_ref || donation.id,
        payment_method: donation.payment_method,
        amount: Number(donation.amount),
        http_status_code: 200,
        payload_json: payload,
      });
      return { donation, idempotent: true, ignored: false };
    }

    const updated = await settleOrRejectDonationTx(conn, donation, {
      targetStatus: isSuccessEvent ? 'Terverifikasi' : 'Ditolak',
      gatewayStatus: isSuccessEvent
        ? 'Settlement'
        : txStatus === 'expire'
          ? 'Expired'
          : 'Deny',
      rejectionReason: isSuccessEvent
        ? null
        : `Pembayaran gagal/kedaluwarsa (${txStatus})`,
      verifiedBy: null,
      eventName: isSuccessEvent ? 'payment.settled' : `payment.${txStatus}`,
      webhookPayload: payload,
    });

    return { donation: updated, idempotent: false, ignored: false };
  });

  return {
    ...mapDonationDto(result.donation),
    idempotent: result.idempotent,
  };
}

/**
 * Otorisasi manual (Setujui / Tolak) transaksi Menunggu oleh Admin Sedekah secara atomik.
 */
export async function verifyDonationByAdmin(id, { status, rejectionReason }, adminUserId) {
  if (!['Terverifikasi', 'Ditolak'].includes(status)) {
    throw new AppError(
      "Status verifikasi harus bernilai 'Terverifikasi' atau 'Ditolak'",
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const updated = await withTransaction(async (conn) => {
    const donation = await findDonationByIdForUpdate(conn, id);
    if (!donation) {
      throw new AppError(`Transaksi donasi ${id} tidak ditemukan`, 404, 'NOT_FOUND');
    }

    if (donation.donation_status !== 'Menunggu') {
      throw new AppError(
        `Transaksi ${id} sudah berstatus '${donation.donation_status}' dan tidak dapat diverifikasi ulang`,
        422,
        'UNPROCESSABLE_ENTITY'
      );
    }

    return settleOrRejectDonationTx(conn, donation, {
      targetStatus: status,
      gatewayStatus:
        status === 'Terverifikasi'
          ? donation.channel_id
            ? 'Settlement'
            : 'Manual'
          : 'Deny',
      rejectionReason:
        status === 'Ditolak'
          ? rejectionReason || 'Ditolak saat verifikasi manual Admin Sedekah'
          : null,
      verifiedBy: adminUserId,
      eventName: null,
      webhookPayload: null,
    });
  });

  return mapDonationDto(updated);
}

export async function listDonations(filters = {}) {
  const rows = await findAllDonations(filters);
  return rows.map(mapDonationDto);
}

export async function getDonationDetail(id) {
  const row = await findDonationById(id);
  if (!row) {
    throw new AppError(`Transaksi donasi ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }
  return mapDonationDto(row);
}

export async function updateDonation(id, payload) {
  const existing = await findDonationById(id);
  if (!existing) {
    throw new AppError(`Transaksi donasi ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  const nextAmount =
    payload.amount !== undefined ? Number(payload.amount) : Number(existing.amount);
  if (Number.isNaN(nextAmount) || nextAmount < 1000) {
    throw new AppError('Nominal donasi tidak valid', 422, 'UNPROCESSABLE_ENTITY');
  }

  if (
    existing.donation_status === 'Terverifikasi' &&
    nextAmount !== Number(existing.amount)
  ) {
    throw new AppError(
      'Nominal transaksi yang sudah Terverifikasi tidak dapat diubah demi integritas saldo',
      409,
      'CONFLICT'
    );
  }

  const isAnonymous =
    payload.isAnonymous !== undefined
      ? Boolean(payload.isAnonymous)
      : Boolean(existing.is_anonymous);

  const updated = await updateDonationById(id, {
    donor_name: isAnonymous
      ? 'Hamba Allah'
      : payload.donorName !== undefined
        ? String(payload.donorName).trim()
        : existing.donor_name,
    donor_phone:
      payload.donorPhone !== undefined ? payload.donorPhone : existing.donor_phone,
    is_anonymous: isAnonymous,
    amount: nextAmount,
    payment_method:
      payload.method !== undefined ? payload.method : existing.payment_method,
    channel_id: payload.channel !== undefined ? payload.channel : existing.channel_id,
    notes_text: payload.notes !== undefined ? payload.notes : existing.notes_text,
  });

  return mapDonationDto(updated);
}

export async function deleteDonation(id) {
  const existing = await findDonationById(id);
  if (!existing) {
    throw new AppError(`Transaksi donasi ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  if (existing.donation_status === 'Terverifikasi') {
    throw new AppError(
      'Transaksi yang sudah Terverifikasi tidak dapat dihapus agar saldo program tetap sinkron',
      409,
      'CONFLICT'
    );
  }

  await deleteDonationById(id);
  return { deletedId: id };
}

export async function listWebhookLogs() {
  const rows = await findAllWebhookLogs();
  return rows.map((log) => ({
    id: log.id,
    donationId: log.donation_id,
    eventName: log.event_name,
    gatewayRef: log.gateway_ref,
    paymentMethod: log.payment_method,
    amount: Number(log.amount || 0),
    httpStatusCode: Number(log.http_status_code || 200),
    payload:
      typeof log.payload_json === 'string'
        ? JSON.parse(log.payload_json)
        : log.payload_json,
    receivedAt: log.received_at,
  }));
}
