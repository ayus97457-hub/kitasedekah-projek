import {
  countProgramRelations,
  countProgramsUsingCategory,
  deleteProgramById,
  deleteProgramCategoryById,
  findAllProgramCategories,
  findAllPrograms,
  findLastProgramId,
  findProgramById,
  findProgramCategoryById,
  findProgramCategoryByNormalizedName,
  findProgramDistributions,
  findProgramVerifiedDonations,
  insertProgram,
  insertProgramCategory,
  updateProgramById,
} from '../repositories/programRepository.js';
import { AppError } from '../utils/appError.js';
import { formatPrefixedSequence } from '../utils/idGenerator.js';

const VALID_STATUSES = ['Draft', 'Aktif', 'Tercapai', 'Ditutup'];
const DEFAULT_PROGRAM_IMAGE =
  'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85';

function normalizeCategoryInput(rawName) {
  const cleaned = String(rawName || '')
    .trim()
    .replace(/\s+/g, ' ');
  const normalizedName = cleaned.toLowerCase();
  const slug = normalizedName
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return { cleaned, normalizedName, slug };
}

function formatIsoDateOrNull(dateValue) {
  if (!dateValue) return null;
  if (dateValue instanceof Date) return dateValue.toISOString().slice(0, 10);
  const str = String(dateValue).trim();
  return str ? str.slice(0, 10) : null;
}

function computeDaysFromEndDate(endDateIso) {
  const [y, m, d] = endDateIso.split('-').map(Number);
  const targetUtc = Date.UTC(y, m - 1, d);
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const diffDays = Math.ceil((targetUtc - todayUtc) / (24 * 60 * 60 * 1000));
  return Math.max(0, diffDays);
}

function addDaysToTodayIso(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + Number(days));
  return d.toISOString().slice(0, 10);
}

function parseBooleanFlag(value, defaultValue = false) {
  if (value === undefined || value === null) return defaultValue;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  const str = String(value).trim().toLowerCase();
  if (['true', '1', 'yes', 'ya'].includes(str)) return true;
  if (['false', '0', 'no', 'tidak', ''].includes(str)) return false;
  return Boolean(value);
}

function parseIsoDateStrict(rawDate, fieldLabel) {
  const dateStr = String(rawDate).trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new AppError(
      `Format ${fieldLabel} harus YYYY-MM-DD`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== dateStr) {
    throw new AppError(
      `${fieldLabel} tidak valid`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }
  return dateStr;
}

/**
 * Menormalkan & menyelesaikan kategori program (menggunakan kategori master yang sudah ada
 * jika cocok secara case-insensitive/spasi, atau otomatis mendaftarkan kategori manual baru).
 * Jika isManualCategory=true dan kategori sudah terdaftar, tolak dengan 409 CONFLICT.
 */
async function resolveOrCreateCategory({ category, categoryId, isManualCategory = false }, actorId = null) {
  if (categoryId !== undefined && categoryId !== null && String(categoryId).trim() !== '') {
    const existingById = await findProgramCategoryById(Number(categoryId));
    if (!existingById) {
      throw new AppError(
        `Kategori program dengan ID ${categoryId} tidak ditemukan`,
        404,
        'NOT_FOUND'
      );
    }
    return existingById;
  }

  const { cleaned, normalizedName, slug } = normalizeCategoryInput(category);
  if (!cleaned || cleaned.length < 2 || cleaned.length > 100) {
    throw new AppError(
      'Nama kategori program wajib diisi (2–100 karakter)',
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const existing = await findProgramCategoryByNormalizedName(normalizedName);
  if (existing) {
    if (isManualCategory) {
      throw new AppError(
        `Kategori '${existing.name}' sudah terdaftar (duplikat tidak diizinkan)`,
        409,
        'CONFLICT'
      );
    }
    return existing;
  }

  try {
    return await insertProgramCategory({
      name: cleaned,
      slug: slug || `cat-${Date.now()}`,
      normalizedName,
      createdBy: actorId,
    });
  } catch (err) {
    if (err?.code === 'ER_DUP_ENTRY') {
      if (isManualCategory) {
        throw new AppError(
          `Kategori '${cleaned}' sudah terdaftar (duplikat tidak diizinkan)`,
          409,
          'CONFLICT'
        );
      }
      const retry = await findProgramCategoryByNormalizedName(normalizedName);
      if (retry) return retry;
    }
    throw err;
  }
}

/**
 * Memvalidasi durasi kampanye: mendukung start_date, end_date, dan toggle is_unlimited.
 * Saat is_unlimited aktif, end_date & days_remaining boleh null/opsional.
 */
function resolveCampaignDuration(payload, existing = null) {
  const hasIsUnlimited =
    payload.isUnlimited !== undefined || payload.is_unlimited !== undefined;
  const isUnlimited = hasIsUnlimited
    ? parseBooleanFlag(
        payload.isUnlimited !== undefined ? payload.isUnlimited : payload.is_unlimited,
        false
      )
    : Boolean(existing?.is_unlimited);

  const rawStartDate =
    payload.startDate !== undefined
      ? payload.startDate
      : payload.start_date !== undefined
        ? payload.start_date
        : undefined;

  let startDateStr = formatIsoDateOrNull(existing?.start_date) || new Date().toISOString().slice(0, 10);
  if (rawStartDate !== undefined && rawStartDate !== null && String(rawStartDate).trim() !== '') {
    startDateStr = parseIsoDateStrict(rawStartDate, 'tanggal mulai (start_date)');
  } else if (rawStartDate === null) {
    startDateStr = null;
  }

  if (isUnlimited) {
    return {
      is_unlimited: 1,
      start_date: startDateStr,
      end_date: null,
      days_remaining: null,
    };
  }

  const rawEndDate =
    payload.endDate !== undefined
      ? payload.endDate
      : payload.end_date !== undefined
        ? payload.end_date
        : undefined;
  const rawDays =
    payload.days !== undefined
      ? payload.days
      : payload.days_remaining !== undefined
        ? payload.days_remaining
        : undefined;

  if (rawEndDate !== undefined && rawEndDate !== null && String(rawEndDate).trim() !== '') {
    const endDateStr = parseIsoDateStrict(rawEndDate, 'tanggal berakhir (end_date)');

    if (startDateStr && endDateStr < startDateStr) {
      throw new AppError(
        'Tanggal berakhir (end_date) tidak boleh lebih awal daripada tanggal mulai (start_date)',
        422,
        'UNPROCESSABLE_ENTITY'
      );
    }

    const computedDays = computeDaysFromEndDate(endDateStr);
    const daysRemaining =
      rawDays !== undefined && rawDays !== null && String(rawDays).trim() !== ''
        ? Number(rawDays)
        : computedDays;

    if (Number.isNaN(daysRemaining) || daysRemaining < 0) {
      throw new AppError(
        'Sisa hari kampanye tidak boleh bernilai negatif',
        422,
        'UNPROCESSABLE_ENTITY'
      );
    }

    return {
      is_unlimited: 0,
      start_date: startDateStr,
      end_date: endDateStr,
      days_remaining: daysRemaining,
    };
  }

  if (rawDays !== undefined && rawDays !== null && String(rawDays).trim() !== '') {
    const daysNum = Number(rawDays);
    if (Number.isNaN(daysNum) || daysNum < 0) {
      throw new AppError(
        'Sisa hari kampanye tidak boleh bernilai negatif',
        422,
        'UNPROCESSABLE_ENTITY'
      );
    }
    return {
      is_unlimited: 0,
      start_date: startDateStr,
      end_date: daysNum > 0 ? addDaysToTodayIso(daysNum) : null,
      days_remaining: daysNum,
    };
  }

  // Pada update tanpa perubahan durasi (jika sebelumnya bukan unlimited)
  if (
    existing &&
    !existing.is_unlimited &&
    rawEndDate === undefined &&
    rawDays === undefined
  ) {
    const existingEnd = formatIsoDateOrNull(existing.end_date);
    if (startDateStr && existingEnd && existingEnd < startDateStr) {
      throw new AppError(
        'Tanggal berakhir (end_date) tidak boleh lebih awal daripada tanggal mulai (start_date)',
        422,
        'UNPROCESSABLE_ENTITY'
      );
    }
    return {
      is_unlimited: 0,
      start_date: startDateStr,
      end_date: existingEnd,
      days_remaining:
        existing.days_remaining !== null && existing.days_remaining !== undefined
          ? Number(existing.days_remaining)
          : 30,
    };
  }

  // Jika request membuat kampanye baru atau menonaktifkan is_unlimited tanpa memberi end_date maupun days
  if (rawEndDate === null || rawDays === null || (existing && existing.is_unlimited)) {
    throw new AppError(
      'Tanggal berakhir (end_date) atau durasi hari wajib diisi jika kampanye tidak tanpa batas (is_unlimited=false)',
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  return {
    is_unlimited: 0,
    start_date: startDateStr,
    end_date: addDaysToTodayIso(30),
    days_remaining: 30,
  };
}

export function mapProgramCategoryDto(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    isActive: Boolean(row.is_active),
  };
}

export function mapProgramDto(row) {
  if (!row) return null;
  const isUnlimited = Boolean(row.is_unlimited);
  const startDate = formatIsoDateOrNull(row.start_date);
  const endDate = isUnlimited ? null : formatIsoDateOrNull(row.end_date);
  let days = null;
  if (!isUnlimited) {
    if (row.days_remaining !== null && row.days_remaining !== undefined) {
      days = Number(row.days_remaining);
    } else if (endDate) {
      days = computeDaysFromEndDate(endDate);
    } else {
      days = 0;
    }
  }

  return {
    id: row.id,
    title: row.title,
    category: row.category,
    categoryId: row.category_id || null,
    target: Number(row.target_amount || 0),
    collected: Number(row.collected_amount || 0),
    days,
    isUnlimited,
    is_unlimited: isUnlimited,
    startDate,
    start_date: startDate,
    endDate,
    end_date: endDate,
    status: row.program_status,
    image: row.image_url || DEFAULT_PROGRAM_IMAGE,
    donors: Number(row.donors_count || 0),
    description: row.description_text,
  };
}

// ── CATEGORY SERVICES ─────────────────────────────────────────────────────────

export async function listProgramCategories() {
  const rows = await findAllProgramCategories(true);
  return rows.map(mapProgramCategoryDto);
}

export async function createProgramCategory(payload, actorId = null) {
  const { cleaned, normalizedName, slug } = normalizeCategoryInput(
    payload?.name || payload?.category
  );

  if (!cleaned || cleaned.length < 2 || cleaned.length > 100) {
    throw new AppError(
      'Nama kategori program wajib diisi (2–100 karakter)',
      400,
      'BAD_REQUEST'
    );
  }

  const existing = await findProgramCategoryByNormalizedName(normalizedName);
  if (existing) {
    throw new AppError(
      `Kategori '${existing.name}' sudah terdaftar (duplikat tidak diizinkan)`,
      409,
      'CONFLICT'
    );
  }

  const created = await insertProgramCategory({
    name: cleaned,
    slug: slug || `cat-${Date.now()}`,
    normalizedName,
    createdBy: actorId,
  });

  return mapProgramCategoryDto(created);
}

export async function deleteProgramCategory(id) {
  const existing = await findProgramCategoryById(id);
  if (!existing) {
    throw new AppError(`Kategori dengan ID ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  const usageCount = await countProgramsUsingCategory(existing.id, existing.name);
  if (usageCount > 0) {
    throw new AppError(
      `Kategori '${existing.name}' tidak dapat dihapus karena masih digunakan oleh ${usageCount} program`,
      409,
      'CONFLICT'
    );
  }

  await deleteProgramCategoryById(id);
  return { deletedId: Number(id) };
}

// ── PROGRAM SERVICES ──────────────────────────────────────────────────────────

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
  const target = Number(payload.target);
  const status = payload.status || 'Aktif';
  const description = String(payload.description || '').trim();

  if (!title || (!payload.category && !payload.categoryId) || !description) {
    throw new AppError(
      'Judul, kategori, dan deskripsi program wajib diisi',
      400,
      'BAD_REQUEST'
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

  const resolvedCategory = await resolveOrCreateCategory(
    {
      category: payload.category,
      categoryId: payload.categoryId,
      isManualCategory: parseBooleanFlag(
        payload.isManualCategory ?? payload.is_manual_category,
        false
      ),
    },
    actorId
  );
  const duration = resolveCampaignDuration(payload, null);

  const lastId = await findLastProgramId();
  const newId = formatPrefixedSequence('PG', lastId, 3);

  const created = await insertProgram({
    id: newId,
    title,
    category: resolvedCategory.name,
    category_id: resolvedCategory.id,
    target_amount: target,
    collected_amount: 0,
    days_remaining: duration.days_remaining,
    is_unlimited: duration.is_unlimited,
    start_date: duration.start_date,
    end_date: duration.end_date,
    program_status: status,
    image_url: payload.image || DEFAULT_PROGRAM_IMAGE,
    donors_count: 0,
    description_text: description,
    created_by: actorId || null,
  });

  return mapProgramDto(created);
}

export async function updateProgram(id, payload, actorId = null) {
  const existing = await findProgramById(id);
  if (!existing) {
    throw new AppError(`Program dengan ID ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  const nextTitle =
    payload.title !== undefined ? String(payload.title).trim() : existing.title;
  const nextTarget =
    payload.target !== undefined
      ? Number(payload.target)
      : Number(existing.target_amount);
  const nextStatus =
    payload.status !== undefined ? payload.status : existing.program_status;
  const nextDescription =
    payload.description !== undefined
      ? String(payload.description).trim()
      : existing.description_text;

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

  let nextCategoryName = existing.category;
  let nextCategoryId = existing.category_id;
  if (payload.category !== undefined || payload.categoryId !== undefined) {
    const resolvedCategory = await resolveOrCreateCategory(
      {
        category: payload.category,
        categoryId: payload.categoryId,
        isManualCategory: parseBooleanFlag(
          payload.isManualCategory ?? payload.is_manual_category,
          false
        ),
      },
      actorId
    );
    nextCategoryName = resolvedCategory.name;
    nextCategoryId = resolvedCategory.id;
  }

  const duration = resolveCampaignDuration(payload, existing);

  const updated = await updateProgramById(id, {
    title: nextTitle,
    category: nextCategoryName,
    category_id: nextCategoryId,
    target_amount: nextTarget,
    days_remaining: duration.days_remaining,
    is_unlimited: duration.is_unlimited,
    start_date: duration.start_date,
    end_date: duration.end_date,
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
