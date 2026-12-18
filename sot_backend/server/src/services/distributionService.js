import { withTransaction } from '../config/db.js';
import { findAllConfigs } from '../repositories/contentRepository.js';
import {
  deleteDistributionById,
  findAllDistributions,
  findDistributionById,
  findLastDistributionId,
  getFinancialReportQueries,
  getProgramAndGlobalBalanceForUpdate,
  insertDistribution,
  updateDistributionById,
} from '../repositories/distributionRepository.js';
import { AppError } from '../utils/appError.js';
import { formatBastRef, formatPrefixedSequence } from '../utils/idGenerator.js';

const VALID_STATUSES = ['Tersalurkan', 'Direncanakan'];
const DEFAULT_DOC_IMAGE =
  'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85';

function formatIsoDate(dateValue) {
  if (!dateValue) return new Date().toISOString().slice(0, 10);
  if (dateValue instanceof Date) return dateValue.toISOString().slice(0, 10);
  return String(dateValue).slice(0, 10);
}

export function mapDistributionDto(row) {
  if (!row) return null;
  return {
    id: row.id,
    programId: row.program_id,
    program: row.program_title || '-',
    programCategory: row.program_category || null,
    recipient: row.recipient_name,
    category: row.mustahik_category,
    bastRef: row.bast_ref,
    beneficiaryCount: Number(row.beneficiary_count || 0),
    amount: Number(row.amount || 0),
    date: formatIsoDate(row.distribution_date),
    status: row.distribution_status,
    documentation: row.documentation_url || DEFAULT_DOC_IMAGE,
    notes: row.notes_text || '',
    validatedBy: row.validated_by,
  };
}

export async function listDistributions(filters = {}) {
  const rows = await findAllDistributions(filters);
  const items = rows.map(mapDistributionDto);
  const totalBeneficiaries = items.reduce(
    (sum, item) => sum + (item.beneficiaryCount || 0),
    0
  );
  return {
    items,
    meta: {
      total: items.length,
      totalBeneficiaries,
    },
  };
}

export async function getDistributionDetail(id) {
  const [row, configs] = await Promise.all([
    findDistributionById(id),
    findAllConfigs(),
  ]);

  if (!row) {
    throw new AppError(
      `Data penyaluran BAST ${id} tidak ditemukan`,
      404,
      'NOT_FOUND'
    );
  }

  const organization = {};
  for (const cfg of configs) {
    if (cfg.config_group === 'organization') {
      organization[cfg.config_key] = cfg.config_value;
    }
  }

  return {
    ...mapDistributionDto(row),
    organization,
  };
}

export async function createDistribution(payload, adminUserId) {
  const programId = String(payload.programId || '').trim();
  const recipient = String(payload.recipient || '').trim();
  const category = String(payload.category || '').trim();
  const beneficiaryCount = Number(payload.beneficiaryCount || 1);
  const amount = Number(payload.amount);
  const status = payload.status || 'Tersalurkan';
  const dateStr = formatIsoDate(payload.date);

  if (!programId || !recipient || !category) {
    throw new AppError(
      'Program, penerima manfaat, dan kategori mustahik wajib diisi',
      400,
      'BAD_REQUEST'
    );
  }

  if (!VALID_STATUSES.includes(status)) {
    throw new AppError(
      `Status penyaluran harus salah satu dari: ${VALID_STATUSES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  if (Number.isNaN(amount) || amount <= 0) {
    throw new AppError(
      'Nominal penyaluran dana harus lebih besar dari 0',
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  if (Number.isNaN(beneficiaryCount) || beneficiaryCount < 1) {
    throw new AppError(
      'Jumlah penerima manfaat minimal 1',
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const created = await withTransaction(async (conn) => {
    const balance = await getProgramAndGlobalBalanceForUpdate(conn, programId);
    if (!balance.program) {
      throw new AppError(`Program ${programId} tidak ditemukan`, 404, 'NOT_FOUND');
    }

    if (status === 'Tersalurkan') {
      const globalAvailable = balance.globalCollected - balance.globalDistributed;
      if (amount > globalAvailable) {
        throw new AppError(
          `Dana penyaluran melebihi saldo kas bersih tersedia (Tersedia: Rp ${globalAvailable.toLocaleString('id-ID')})`,
          422,
          'UNPROCESSABLE_ENTITY'
        );
      }
    }

    const lastId = await findLastDistributionId(conn);
    const newId = formatPrefixedSequence('SL', lastId, 3);
    const bastRef = formatBastRef(newId, dateStr);

    return insertDistribution(conn, {
      id: newId,
      program_id: programId,
      recipient_name: recipient,
      mustahik_category: category,
      bast_ref: bastRef,
      beneficiary_count: beneficiaryCount,
      amount,
      distribution_date: dateStr,
      distribution_status: status,
      documentation_url: payload.documentation || DEFAULT_DOC_IMAGE,
      notes_text: payload.notes || '',
      validated_by:
        payload.validatedBy || "Yayasan Pondok Pesantren Motivator Qur'an",
      created_by: adminUserId || null,
    });
  });

  return mapDistributionDto(created);
}

export async function updateDistribution(id, payload) {
  const updated = await withTransaction(async (conn) => {
    const existing = await findDistributionById(id, conn);
    if (!existing) {
      throw new AppError(`Data penyaluran ${id} tidak ditemukan`, 404, 'NOT_FOUND');
    }

    const nextProgramId =
      payload.programId !== undefined
        ? String(payload.programId).trim()
        : existing.program_id;
    const nextAmount =
      payload.amount !== undefined ? Number(payload.amount) : Number(existing.amount);
    const nextStatus =
      payload.status !== undefined ? payload.status : existing.distribution_status;
    const nextBeneficiaryCount =
      payload.beneficiaryCount !== undefined
        ? Number(payload.beneficiaryCount)
        : Number(existing.beneficiary_count);

    if (!VALID_STATUSES.includes(nextStatus)) {
      throw new AppError(
        `Status penyaluran harus salah satu dari: ${VALID_STATUSES.join(', ')}`,
        422,
        'UNPROCESSABLE_ENTITY'
      );
    }

    if (Number.isNaN(nextAmount) || nextAmount <= 0) {
      throw new AppError(
        'Nominal penyaluran dana harus lebih besar dari 0',
        422,
        'UNPROCESSABLE_ENTITY'
      );
    }

    const balance = await getProgramAndGlobalBalanceForUpdate(
      conn,
      nextProgramId,
      id
    );
    if (!balance.program) {
      throw new AppError(
        `Program ${nextProgramId} tidak ditemukan`,
        404,
        'NOT_FOUND'
      );
    }

    if (nextStatus === 'Tersalurkan') {
      const globalAvailable = balance.globalCollected - balance.globalDistributed;
      if (nextAmount > globalAvailable) {
        throw new AppError(
          `Nominal baru melebihi saldo kas bersih tersedia (Tersedia: Rp ${globalAvailable.toLocaleString('id-ID')})`,
          422,
          'UNPROCESSABLE_ENTITY'
        );
      }
    }

    return updateDistributionById(conn, id, {
      program_id: nextProgramId,
      recipient_name:
        payload.recipient !== undefined
          ? String(payload.recipient).trim()
          : existing.recipient_name,
      mustahik_category:
        payload.category !== undefined
          ? String(payload.category).trim()
          : existing.mustahik_category,
      beneficiary_count: nextBeneficiaryCount,
      amount: nextAmount,
      distribution_date:
        payload.date !== undefined
          ? formatIsoDate(payload.date)
          : formatIsoDate(existing.distribution_date),
      distribution_status: nextStatus,
      documentation_url:
        payload.documentation !== undefined
          ? payload.documentation
          : existing.documentation_url,
      notes_text: payload.notes !== undefined ? payload.notes : existing.notes_text,
      validated_by:
        payload.validatedBy !== undefined
          ? payload.validatedBy
          : existing.validated_by,
    });
  });

  return mapDistributionDto(updated);
}

export async function deleteDistribution(id) {
  const existing = await findDistributionById(id);
  if (!existing) {
    throw new AppError(`Data penyaluran ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }
  await deleteDistributionById(id);
  return { deletedId: id };
}

export async function getFinancialReport() {
  const raw = await getFinancialReportQueries();

  const totalProgramCollected = Number(
    raw.programAggregate.total_program_collected || 0
  );
  const totalVerifiedDonations = Number(
    raw.verifiedDonationAggregate.total_verified_donations || 0
  );
  const totalDistributed = Number(
    raw.distributionAggregate.total_distributed || 0
  );
  const totalBeneficiaries = Number(
    raw.distributionAggregate.total_beneficiaries || 0
  );

  const netBalance = totalProgramCollected - totalDistributed;
  const absorptionRatio =
    totalProgramCollected > 0
      ? Math.round((totalDistributed / totalProgramCollected) * 1000) / 10
      : 0;

  return {
    summary: {
      totalProgramCollected,
      totalVerifiedDonations,
      totalDistributed,
      netBalance,
      absorptionRatio,
      totalBeneficiaries,
    },
    programBreakdown: raw.programBreakdown.map((p) => {
      const collected = Number(p.collected_amount || 0);
      const distributed = Number(p.distributed_amount || 0);
      return {
        id: p.id,
        title: p.title,
        category: p.category,
        status: p.program_status,
        target: Number(p.target_amount || 0),
        collected,
        verifiedDonations: Number(p.verified_donations || 0),
        distributed,
        balance: collected - distributed,
        beneficiariesCount: Number(p.beneficiaries_count || 0),
      };
    }),
  };
}
