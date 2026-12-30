import {
  createManualDonation,
  createMidtransSnapForDonation,
  createPublicDonation,
  deleteDonation,
  fetchPublicMidtransConfig,
  getDonationDetail,
  getDonationInvoice,
  handleGatewayWebhook,
  listDonations,
  listWebhookLogs,
  simulateSandboxPayment,
  syncMidtransTransactionStatus,
  trackPublicDonations,
  updateDonation,
  verifyDonationByAdmin,
} from '../services/donationService.js';
import { sendSuccess } from '../utils/responseHelper.js';

export async function postPublicDonation(req, res, next) {
  try {
    const created = await createPublicDonation(req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message:
        'Transaksi donasi berhasil dibuat, silakan selesaikan pembayaran',
      data: created,
    });
  } catch (error) {
    return next(error);
  }
}

export async function postManualDonation(req, res, next) {
  try {
    const created = await createManualDonation(req.body, req.user.id);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Donasi manual berhasil dicatat dan terverifikasi',
      data: created,
    });
  } catch (error) {
    return next(error);
  }
}

export async function trackDonations(req, res, next) {
  try {
    const results = await trackPublicDonations(req.query.q);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Hasil pelacakan donasi berhasil diambil',
      data: results,
      meta: { total: results.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function fetchDonationInvoice(req, res, next) {
  try {
    const invoice = await getDonationInvoice(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Nota sedekah digital berhasil diambil',
      data: invoice,
    });
  } catch (error) {
    return next(error);
  }
}

export async function postSimulatePayment(req, res, next) {
  try {
    const updated = await simulateSandboxPayment(req.params.id, req.body?.action);
    return sendSuccess(res, {
      statusCode: 200,
      message:
        updated.status === 'Terverifikasi'
          ? 'Simulasi pembayaran berhasil (Settlement)'
          : 'Simulasi pembayaran kedaluwarsa (Expired)',
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
}

export async function postGatewayWebhook(req, res, next) {
  try {
    const result = await handleGatewayWebhook(req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: result.idempotent
        ? 'Webhook diterima (idempoten, status sudah diproses)'
        : 'Callback webhook pembayaran berhasil diproses',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getDonations(req, res, next) {
  try {
    const donations = await listDonations({
      status: req.query.status,
      channel: req.query.channel,
      programId: req.query.programId,
      q: req.query.q,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar transaksi donasi berhasil diambil',
      data: donations,
      meta: { total: donations.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getDonationById(req, res, next) {
  try {
    const donation = await getDonationDetail(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Detail transaksi donasi berhasil diambil',
      data: donation,
    });
  } catch (error) {
    return next(error);
  }
}

export async function patchVerifyDonation(req, res, next) {
  try {
    const updated = await verifyDonationByAdmin(
      req.params.id,
      req.body,
      req.user.id
    );
    return sendSuccess(res, {
      statusCode: 200,
      message:
        updated.status === 'Terverifikasi'
          ? `Transaksi ${updated.id} berhasil diverifikasi`
          : `Transaksi ${updated.id} ditandai Ditolak`,
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
}

export async function putDonation(req, res, next) {
  try {
    const updated = await updateDonation(req.params.id, req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Data transaksi donasi berhasil diperbarui',
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
}

export async function removeDonation(req, res, next) {
  try {
    const result = await deleteDonation(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Catatan transaksi donasi berhasil dihapus',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getWebhookLogs(req, res, next) {
  try {
    const logs = await listWebhookLogs();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Riwayat log webhook Payment Gateway berhasil diambil',
      data: logs,
      meta: { total: logs.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function postMidtransSnapToken(req, res, next) {
  try {
    const snapData = await createMidtransSnapForDonation(req.params.id);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Token Midtrans Snap berhasil dibuat',
      data: snapData,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getMidtransStatusSync(req, res, next) {
  try {
    const result = await syncMidtransTransactionStatus(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Status transaksi berhasil disinkronkan dari Midtrans',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export function getMidtransConfig(req, res, next) {
  try {
    const data = fetchPublicMidtransConfig();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Konfigurasi publik Midtrans berhasil diambil',
      data,
    });
  } catch (error) {
    return next(error);
  }
}
