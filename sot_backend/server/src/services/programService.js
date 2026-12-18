import {
  countProgramRelations,
  deleteProgramById,
  findAllPrograms,
  findLastProgramId,
  findProgramById,
  findProgramDistributions,
  findProgramVerifiedDonations,
  insertProgram,
  updateProgramById,
} from '../repositories/programRepository.js';
import { AppError } from '../utils/appError.js';
import { formatPrefixedSequence } from '../utils/idGenerator.js';

const VALID_CATEGORIES = [
  'Bantuan Pangan',
  'Pendidikan',
  'Infrastruktur',
  'Kemanusiaan',
];
const VALID_STATUSES = ['Draft', 'Aktif', 'Tercapai', 'Ditutup'];
const DEFAULT_PROGRAM_IMAGE =
  'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85';

export function mapProgramDto(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    target: Number(row.target_amount || 0),
    collected: Number(row.collected_amount || 0),
    days: Number(row.days_remaining || 0),
    status: row.program_status,
    image: row.image_url || DEFAULT_PROGRAM_IMAGE,
    donors: Number(row.donors_count || 0),
    description: row.description_text,
  };
}

export async function listPrograms(filters = {}) {
  const rows = await findAllPrograms(filters);
  return rows.map(mapProgramDto);
}

export async function getProgramDetail(id) {
  const program = await findProgramById(id);
  if (!program) {
    throw new AppError(`Program dengan ID ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  const [distributions, verifiedDonations] = await Promise.all([
    findProgramDistributions(id),
    findProgramVerifiedDonations(id),
  ]);

  return {
    ...mapProgramDto(program),
    distributions: distributions.map((dist) => ({
      id: dist.id,
      programId: dist.program_id,
      recipient: dist.recipient_name,
      category: dist.mustahik_category,
      bastRef: dist.bast_ref,
      beneficiaryCount: Number(dist.beneficiary_count || 0),
      amount: Number(dist.amount || 0),
      date: dist.distribution_date,
      status: dist.distribution_status,
      documentation: dist.documentation_url,
      notes: dist.notes_text || '',
      validatedBy: dist.validated_by,
    })),
    donations: verifiedDonations.map((don) => ({
      id: don.id,
      donor: don.is_anonymous ? 'Hamba Allah' : don.donor_name,
      isAnonymous: Boolean(don.is_anonymous),
      amount: Number(don.amount || 0),
      date: don.transaction_date,
      method: don.payment_method,
      notes: don.notes_text || '',
    })),
  };
}

export async function createProgram(payload, actorId) {
  const title = String(payload.title || '').trim();
  const category = payload.category;
  const target = Number(payload.target);
  const days = payload.days !== undefined ? Number(payload.days) : 30;
  const status = payload.status || 'Aktif';
  const description = String(payload.description || '').trim();

  if (!title || !category || !description) {
    throw new AppError(
      'Judul, kategori, dan deskripsi program wajib diisi',
      400,
      'BAD_REQUEST'
    );
  }

  if (!VALID_CATEGORIES.includes(category)) {
    throw new AppError(
      `Kategori program harus salah satu dari: ${VALID_CATEGORIES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  if (!VALID_STATUSES.includes(status)) {
    throw new AppError(
      `Status program harus salah satu dari: ${VALID_STATUSES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  if (Number.isNaN(target) || target <= 0) {
    throw new AppError(
      'Target dana program harus lebih besar dari 0',
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  if (Number.isNaN(days) || days < 0) {
    throw new AppError(
      'Sisa hari kampanye tidak boleh bernilai negatif',
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const lastId = await findLastProgramId();
  const newId = formatPrefixedSequence('PG', lastId, 3);

  const created = await insertProgram({
    id: newId,
    title,
    category,
    target_amount: target,
    collected_amount: 0,
    days_remaining: days,
    program_status: status,
    image_url: payload.image || DEFAULT_PROGRAM_IMAGE,
    donors_count: 0,
    description_text: description,
    created_by: actorId || null,
  });

  return mapProgramDto(created);
}

export async function updateProgram(id, payload) {
  const existing = await findProgramById(id);
  if (!existing) {
    throw new AppError(`Program dengan ID ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  const nextTitle =
    payload.title !== undefined ? String(payload.title).trim() : existing.title;
  const nextCategory =
    payload.category !== undefined ? payload.category : existing.category;
  const nextTarget =
    payload.target !== undefined
      ? Number(payload.target)
      : Number(existing.target_amount);
  const nextDays =
    payload.days !== undefined
      ? Number(payload.days)
      : Number(existing.days_remaining);
  const nextStatus =
    payload.status !== undefined ? payload.status : existing.program_status;
  const nextDescription =
    payload.description !== undefined
      ? String(payload.description).trim()
      : existing.description_text;

  if (!VALID_CATEGORIES.includes(nextCategory)) {
    throw new AppError(
      `Kategori program harus salah satu dari: ${VALID_CATEGORIES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  if (!VALID_STATUSES.includes(nextStatus)) {
    throw new AppError(
      `Status program harus salah satu dari: ${VALID_STATUSES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  if (Number.isNaN(nextTarget) || nextTarget <= 0) {
    throw new AppError(
      'Target dana program harus lebih besar dari 0',
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  if (Number.isNaN(nextDays) || nextDays < 0) {
    throw new AppError(
      'Sisa hari kampanye tidak boleh bernilai negatif',
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const updated = await updateProgramById(id, {
    title: nextTitle,
    category: nextCategory,
    target_amount: nextTarget,
    days_remaining: nextDays,
    program_status: nextStatus,
    image_url: payload.image !== undefined ? payload.image : existing.image_url,
    description_text: nextDescription,
  });

  return mapProgramDto(updated);
}

export async function deleteProgram(id) {
  const existing = await findProgramById(id);
  if (!existing) {
    throw new AppError(`Program dengan ID ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  const relations = await countProgramRelations(id);
  if (relations.donationsCount > 0 || relations.distributionsCount > 0) {
    throw new AppError(
      'Program tidak dapat dihapus karena sudah memiliki catatan donasi atau penyaluran dana',
      409,
      'CONFLICT'
    );
  }

  await deleteProgramById(id);
  return { deletedId: id };
}
