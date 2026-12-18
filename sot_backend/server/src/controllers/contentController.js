import {
  createActivity,
  createArticle,
  deleteActivity,
  deleteArticle,
  getArticleDetail,
  listActivities,
  listArticles,
  listConfigs,
  listFaqs,
  listPaymentChannels,
  updateActivity,
  updateArticle,
  updateConfig,
} from '../services/contentService.js';
import { sendSuccess } from '../utils/responseHelper.js';

export async function getArticles(req, res, next) {
  try {
    const isAuthenticated = Boolean(req.user);
    const articles = await listArticles(
      {
        category: req.query.category,
        status: req.query.status,
        q: req.query.q,
      },
      isAuthenticated
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar artikel berita & cerita berhasil diambil',
      data: articles,
      meta: { total: articles.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getArticleById(req, res, next) {
  try {
    const isAuthenticated = Boolean(req.user);
    const article = await getArticleDetail(req.params.id, isAuthenticated);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Detail artikel berhasil diambil',
      data: article,
    });
  } catch (error) {
    return next(error);
  }
}

export async function postArticle(req, res, next) {
  try {
    const created = await createArticle(req.body, req.user);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Artikel berita baru berhasil diterbitkan',
      data: created,
    });
  } catch (error) {
    return next(error);
  }
}

export async function putArticle(req, res, next) {
  try {
    const updated = await updateArticle(req.params.id, req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Artikel berita berhasil diperbarui',
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
}

export async function removeArticle(req, res, next) {
  try {
    const result = await deleteArticle(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Artikel berita berhasil dihapus',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getActivities(req, res, next) {
  try {
    const activities = await listActivities({
      programId: req.query.programId,
      status: req.query.status,
      q: req.query.q,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar galeri dokumentasi kegiatan berhasil diambil',
      data: activities,
      meta: { total: activities.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function postActivity(req, res, next) {
  try {
    const created = await createActivity(req.body, req.user.id);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Foto dokumentasi kegiatan berhasil ditambahkan',
      data: created,
    });
  } catch (error) {
    return next(error);
  }
}

export async function putActivity(req, res, next) {
  try {
    const updated = await updateActivity(req.params.id, req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Foto dokumentasi kegiatan berhasil diperbarui',
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
}

export async function removeActivity(req, res, next) {
  try {
    const result = await deleteActivity(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Foto dokumentasi kegiatan berhasil dihapus',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getFaqs(req, res, next) {
  try {
    const faqs = await listFaqs();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar pertanyaan umum berhasil diambil',
      data: faqs,
      meta: { total: faqs.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function getConfigs(req, res, next) {
  try {
    const configs = await listConfigs();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Konfigurasi platform berhasil diambil',
      data: configs,
      meta: { total: configs.length },
    });
  } catch (error) {
    return next(error);
  }
}

export async function putConfig(req, res, next) {
  try {
    const updated = await updateConfig(req.params.key, req.body?.value);
    return sendSuccess(res, {
      statusCode: 200,
      message: `Konfigurasi '${req.params.key}' berhasil diperbarui`,
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getPaymentChannels(req, res, next) {
  try {
    const channels = await listPaymentChannels();
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Daftar kanal pembayaran berhasil diambil',
      data: channels,
      meta: { total: channels.length },
    });
  } catch (error) {
    return next(error);
  }
}
