import {
  deleteActivityById,
  deleteArticleById,
  findActiveFaqs,
  findActivityById,
  findAllActivities,
  findAllArticles,
  findAllConfigs,
  findAllPaymentChannels,
  findArticleById,
  findConfigByKey,
  findLastActivityId,
  findLastArticleId,
  incrementArticleViewCount,
  insertActivity,
  insertArticle,
  updateActivityById,
  updateArticleById,
  updateConfigByKey,
} from '../repositories/contentRepository.js';
import { findProgramById } from '../repositories/programRepository.js';
import { AppError } from '../utils/appError.js';
import { formatPrefixedSequence } from '../utils/idGenerator.js';

const VALID_ARTICLE_CATEGORIES = [
  'Kabar Penyaluran',
  'Inspirasi',
  'Kisah Penerima',
  'Pengumuman',
];
const VALID_ARTICLE_STATUSES = ['Terbit', 'Draft'];
const VALID_ACTIVITY_STATUSES = ['Aktif', 'Arsip'];
const DEFAULT_IMAGE =
  'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85';

function formatIsoDate(dateValue) {
  if (!dateValue) return new Date().toISOString().slice(0, 10);
  if (dateValue instanceof Date) return dateValue.toISOString().slice(0, 10);
  return String(dateValue).slice(0, 10);
}

export function mapArticleDto(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    author: row.author_name,
    authorId: row.author_id,
    date: formatIsoDate(row.published_date),
    status: row.article_status,
    image: row.image_url || DEFAULT_IMAGE,
    summary: row.summary_text,
    content: row.content_body,
    views: Number(row.view_count || 0),
  };
}

export function mapActivityDto(row) {
  if (!row) return null;
  return {
    id: row.id,
    programId: row.program_id,
    program: row.program_title || null,
    title: row.title,
    date: formatIsoDate(row.activity_date),
    location: row.location_name,
    image: row.image_url,
    description: row.description_text,
    status: row.activity_status,
  };
}

// ── ARTICLES ──────────────────────────────────────────────────────────────────

export async function listArticles(filters = {}, isAuthenticated = false) {
  const effectiveStatus = isAuthenticated
    ? filters.status || 'Semua'
    : 'Terbit';
  const rows = await findAllArticles({
    category: filters.category,
    status: effectiveStatus,
    q: filters.q,
  });
  return rows.map(mapArticleDto);
}

export async function getArticleDetail(id, isAuthenticated = false) {
  const article = await findArticleById(id);
  if (!article) {
    throw new AppError(`Artikel dengan ID ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  if (article.article_status === 'Draft' && !isAuthenticated) {
    throw new AppError(`Artikel dengan ID ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  if (!isAuthenticated) {
    await incrementArticleViewCount(id);
    article.view_count = Number(article.view_count || 0) + 1;
  }

  return mapArticleDto(article);
}

export async function createArticle(payload, user) {
  const title = String(payload.title || '').trim();
  const category = payload.category;
  const status = payload.status || 'Terbit';
  const summary = String(payload.summary || '').trim();
  const content = String(payload.content || '').trim();

  if (!title || !category || !summary || !content) {
    throw new AppError(
      'Judul, kategori, ringkasan, dan isi artikel wajib diisi',
      400,
      'BAD_REQUEST'
    );
  }

  if (!VALID_ARTICLE_CATEGORIES.includes(category)) {
    throw new AppError(
      `Kategori artikel harus salah satu dari: ${VALID_ARTICLE_CATEGORIES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  if (!VALID_ARTICLE_STATUSES.includes(status)) {
    throw new AppError(
      `Status artikel harus salah satu dari: ${VALID_ARTICLE_STATUSES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const lastId = await findLastArticleId();
  const newId = formatPrefixedSequence('ART', lastId, 3);

  const created = await insertArticle({
    id: newId,
    title,
    category,
    author_name: payload.author || user?.name || 'Admin Konten',
    author_id: user?.id || null,
    published_date: formatIsoDate(payload.date),
    article_status: status,
    image_url: payload.image || DEFAULT_IMAGE,
    summary_text: summary,
    content_body: content,
    view_count: 0,
  });

  return mapArticleDto(created);
}

export async function updateArticle(id, payload) {
  const existing = await findArticleById(id);
  if (!existing) {
    throw new AppError(`Artikel dengan ID ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  const nextCategory =
    payload.category !== undefined ? payload.category : existing.category;
  const nextStatus =
    payload.status !== undefined ? payload.status : existing.article_status;

  if (!VALID_ARTICLE_CATEGORIES.includes(nextCategory)) {
    throw new AppError(
      `Kategori artikel harus salah satu dari: ${VALID_ARTICLE_CATEGORIES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  if (!VALID_ARTICLE_STATUSES.includes(nextStatus)) {
    throw new AppError(
      `Status artikel harus salah satu dari: ${VALID_ARTICLE_STATUSES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const updated = await updateArticleById(id, {
    title: payload.title !== undefined ? String(payload.title).trim() : existing.title,
    category: nextCategory,
    author_name:
      payload.author !== undefined ? String(payload.author).trim() : existing.author_name,
    published_date:
      payload.date !== undefined
        ? formatIsoDate(payload.date)
        : formatIsoDate(existing.published_date),
    article_status: nextStatus,
    image_url: payload.image !== undefined ? payload.image : existing.image_url,
    summary_text:
      payload.summary !== undefined ? String(payload.summary).trim() : existing.summary_text,
    content_body:
      payload.content !== undefined ? String(payload.content).trim() : existing.content_body,
  });

  return mapArticleDto(updated);
}

export async function deleteArticle(id) {
  const existing = await findArticleById(id);
  if (!existing) {
    throw new AppError(`Artikel dengan ID ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }
  await deleteArticleById(id);
  return { deletedId: id };
}

// ── ACTIVITIES (GALERI FOTO) ──────────────────────────────────────────────────

export async function listActivities(filters = {}) {
  const rows = await findAllActivities(filters);
  return rows.map(mapActivityDto);
}

export async function createActivity(payload, actorId) {
  const title = String(payload.title || '').trim();
  const location = String(payload.location || '').trim();
  const image = String(payload.image || '').trim();
  const description = String(payload.description || '').trim();
  const status = payload.status || 'Aktif';

  if (!title || !location || !image || !description) {
    throw new AppError(
      'Judul, lokasi, URL gambar, dan deskripsi kegiatan wajib diisi',
      400,
      'BAD_REQUEST'
    );
  }

  if (!VALID_ACTIVITY_STATUSES.includes(status)) {
    throw new AppError(
      `Status galeri harus salah satu dari: ${VALID_ACTIVITY_STATUSES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  if (payload.programId) {
    const prog = await findProgramById(payload.programId);
    if (!prog) {
      throw new AppError(
        `Program terkait ${payload.programId} tidak ditemukan`,
        422,
        'UNPROCESSABLE_ENTITY'
      );
    }
  }

  const lastId = await findLastActivityId();
  const newId = formatPrefixedSequence('ACT', lastId, 3);

  const created = await insertActivity({
    id: newId,
    program_id: payload.programId || null,
    title,
    activity_date: formatIsoDate(payload.date),
    location_name: location,
    image_url: image,
    description_text: description,
    activity_status: status,
    created_by: actorId || null,
  });

  return mapActivityDto(created);
}

export async function updateActivity(id, payload) {
  const existing = await findActivityById(id);
  if (!existing) {
    throw new AppError(`Foto kegiatan ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }

  const nextStatus =
    payload.status !== undefined ? payload.status : existing.activity_status;
  if (!VALID_ACTIVITY_STATUSES.includes(nextStatus)) {
    throw new AppError(
      `Status galeri harus salah satu dari: ${VALID_ACTIVITY_STATUSES.join(', ')}`,
      422,
      'UNPROCESSABLE_ENTITY'
    );
  }

  const nextProgramId =
    payload.programId !== undefined ? payload.programId : existing.program_id;
  if (nextProgramId) {
    const prog = await findProgramById(nextProgramId);
    if (!prog) {
      throw new AppError(
        `Program terkait ${nextProgramId} tidak ditemukan`,
        422,
        'UNPROCESSABLE_ENTITY'
      );
    }
  }

  const updated = await updateActivityById(id, {
    program_id: nextProgramId || null,
    title: payload.title !== undefined ? String(payload.title).trim() : existing.title,
    activity_date:
      payload.date !== undefined
        ? formatIsoDate(payload.date)
        : formatIsoDate(existing.activity_date),
    location_name:
      payload.location !== undefined
        ? String(payload.location).trim()
        : existing.location_name,
    image_url: payload.image !== undefined ? payload.image : existing.image_url,
    description_text:
      payload.description !== undefined
        ? String(payload.description).trim()
        : existing.description_text,
    activity_status: nextStatus,
  });

  return mapActivityDto(updated);
}

export async function deleteActivity(id) {
  const existing = await findActivityById(id);
  if (!existing) {
    throw new AppError(`Foto kegiatan ${id} tidak ditemukan`, 404, 'NOT_FOUND');
  }
  await deleteActivityById(id);
  return { deletedId: id };
}

// ── FAQS, CHANNELS & CONFIGS ──────────────────────────────────────────────────

export async function listFaqs() {
  const rows = await findActiveFaqs();
  return rows.map((f) => ({
    id: f.id,
    q: f.question_text,
    a: f.answer_text,
    sortOrder: f.sort_order,
  }));
}

export async function listConfigs() {
  const rows = await findAllConfigs();
  return rows.map((c) => ({
    key: c.config_key,
    value: c.config_value,
    group: c.config_group,
    description: c.description_text,
    updatedAt: c.updated_at,
  }));
}

export async function updateConfig(key, value) {
  const existing = await findConfigByKey(key);
  if (!existing) {
    throw new AppError(`Konfigurasi '${key}' tidak ditemukan`, 404, 'NOT_FOUND');
  }
  if (value === undefined || value === null || String(value).trim() === '') {
    throw new AppError('Nilai konfigurasi tidak boleh kosong', 400, 'BAD_REQUEST');
  }

  const updated = await updateConfigByKey(key, String(value).trim());
  return {
    key: updated.config_key,
    value: updated.config_value,
    group: updated.config_group,
    description: updated.description_text,
    updatedAt: updated.updated_at,
  };
}

export async function listPaymentChannels() {
  const rows = await findAllPaymentChannels();
  return rows.map((ch) => ({
    id: ch.id,
    name: ch.channel_name,
    type: ch.channel_type,
    fee: ch.fee_label,
    provider: ch.provider_name,
    settlement: ch.settlement_mode,
    status: ch.channel_status,
    icon: ch.icon_name,
  }));
}
