import { pool } from '../config/db.js';

// ── ARTICLES ──────────────────────────────────────────────────────────────────

export async function findAllArticles({ category, status, q } = {}) {
  const conditions = [];
  const params = [];

  if (category && category !== 'Semua') {
    conditions.push('category = ?');
    params.push(category);
  }
  if (status && status !== 'Semua') {
    conditions.push('article_status = ?');
    params.push(status);
  }
  if (q && q.trim() !== '') {
    const like = `%${q.trim()}%`;
    conditions.push('(title LIKE ? OR summary_text LIKE ? OR author_name LIKE ?)');
    params.push(like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.execute(
    `SELECT id, title, category, author_name, author_id, published_date,
            article_status, image_url, summary_text, content_body, view_count,
            created_at, updated_at
     FROM articles
     ${whereClause}
     ORDER BY published_date DESC, created_at DESC`,
    params
  );
  return rows;
}

export async function findArticleById(id) {
  const [rows] = await pool.execute(
    `SELECT id, title, category, author_name, author_id, published_date,
            article_status, image_url, summary_text, content_body, view_count,
            created_at, updated_at
     FROM articles
     WHERE id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

export async function incrementArticleViewCount(id) {
  await pool.execute(
    'UPDATE articles SET view_count = view_count + 1 WHERE id = ?',
    [id]
  );
}

export async function findLastArticleId() {
  const [rows] = await pool.execute(
    `SELECT id
     FROM articles
     WHERE id LIKE 'ART-%'
     ORDER BY CAST(SUBSTRING_INDEX(id, '-', -1) AS UNSIGNED) DESC
     LIMIT 1`
  );
  return rows[0]?.id || null;
}

export async function insertArticle(article) {
  await pool.execute(
    `INSERT INTO articles (
       id, title, category, author_name, author_id, published_date,
       article_status, image_url, summary_text, content_body, view_count
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      article.id,
      article.title,
      article.category,
      article.author_name,
      article.author_id,
      article.published_date,
      article.article_status,
      article.image_url,
      article.summary_text,
      article.content_body,
      article.view_count || 0,
    ]
  );
  return findArticleById(article.id);
}

export async function updateArticleById(id, fields) {
  await pool.execute(
    `UPDATE articles
     SET title = ?,
         category = ?,
         author_name = ?,
         published_date = ?,
         article_status = ?,
         image_url = ?,
         summary_text = ?,
         content_body = ?
     WHERE id = ?`,
    [
      fields.title,
      fields.category,
      fields.author_name,
      fields.published_date,
      fields.article_status,
      fields.image_url,
      fields.summary_text,
      fields.content_body,
      id,
    ]
  );
  return findArticleById(id);
}

export async function deleteArticleById(id) {
  const [result] = await pool.execute('DELETE FROM articles WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

// ── ACTIVITIES (GALERI FOTO) ──────────────────────────────────────────────────

export async function findAllActivities({ programId, status, q } = {}) {
  const conditions = [];
  const params = [];

  if (programId && programId !== 'Semua') {
    conditions.push('a.program_id = ?');
    params.push(programId);
  }
  if (status && status !== 'Semua') {
    conditions.push('a.activity_status = ?');
    params.push(status);
  }
  if (q && q.trim() !== '') {
    const like = `%${q.trim()}%`;
    conditions.push(
      '(a.title LIKE ? OR a.location_name LIKE ? OR a.description_text LIKE ?)'
    );
    params.push(like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.execute(
    `SELECT a.id, a.program_id, p.title AS program_title, a.title,
            a.activity_date, a.location_name, a.image_url, a.description_text,
            a.activity_status, a.created_by, a.created_at, a.updated_at
     FROM activities a
     LEFT JOIN programs p ON p.id = a.program_id
     ${whereClause}
     ORDER BY a.activity_date DESC, a.created_at DESC`,
    params
  );
  return rows;
}

export async function findActivityById(id) {
  const [rows] = await pool.execute(
    `SELECT a.id, a.program_id, p.title AS program_title, a.title,
            a.activity_date, a.location_name, a.image_url, a.description_text,
            a.activity_status, a.created_by, a.created_at, a.updated_at
     FROM activities a
     LEFT JOIN programs p ON p.id = a.program_id
     WHERE a.id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

export async function findLastActivityId() {
  const [rows] = await pool.execute(
    `SELECT id
     FROM activities
     WHERE id LIKE 'ACT-%'
     ORDER BY CAST(SUBSTRING_INDEX(id, '-', -1) AS UNSIGNED) DESC
     LIMIT 1`
  );
  return rows[0]?.id || null;
}

export async function insertActivity(activity) {
  await pool.execute(
    `INSERT INTO activities (
       id, program_id, title, activity_date, location_name,
       image_url, description_text, activity_status, created_by
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      activity.id,
      activity.program_id || null,
      activity.title,
      activity.activity_date,
      activity.location_name,
      activity.image_url,
      activity.description_text,
      activity.activity_status,
      activity.created_by,
    ]
  );
  return findActivityById(activity.id);
}

export async function updateActivityById(id, fields) {
  await pool.execute(
    `UPDATE activities
     SET program_id = ?,
         title = ?,
         activity_date = ?,
         location_name = ?,
         image_url = ?,
         description_text = ?,
         activity_status = ?
     WHERE id = ?`,
    [
      fields.program_id || null,
      fields.title,
      fields.activity_date,
      fields.location_name,
      fields.image_url,
      fields.description_text,
      fields.activity_status,
      id,
    ]
  );
  return findActivityById(id);
}

export async function deleteActivityById(id) {
  const [result] = await pool.execute('DELETE FROM activities WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

// ── FAQS, PAYMENT CHANNELS & PLATFORM CONFIGS ─────────────────────────────────

export async function findActiveFaqs() {
  const [rows] = await pool.execute(
    `SELECT id, question_text, answer_text, sort_order, is_active
     FROM faqs
     WHERE is_active = 1
     ORDER BY sort_order ASC, id ASC`
  );
  return rows;
}

export async function findAllConfigs() {
  const [rows] = await pool.execute(
    `SELECT id, config_key, config_value, config_group, description_text, updated_at
     FROM platform_configs
     ORDER BY config_group ASC, id ASC`
  );
  return rows;
}

export async function findConfigByKey(key) {
  const [rows] = await pool.execute(
    `SELECT id, config_key, config_value, config_group, description_text, updated_at
     FROM platform_configs
     WHERE config_key = ?
     LIMIT 1`,
    [key]
  );
  return rows[0] || null;
}

export async function updateConfigByKey(key, value) {
  await pool.execute(
    `UPDATE platform_configs
     SET config_value = ?
     WHERE config_key = ?`,
    [value, key]
  );
  return findConfigByKey(key);
}

export async function findPaymentChannelById(id) {
  const [rows] = await pool.execute(
    `SELECT id, channel_name, channel_type, fee_label, provider_name,
            settlement_mode, channel_status, icon_name
     FROM payment_channels
     WHERE id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

export async function findAllPaymentChannels() {
  const [rows] = await pool.execute(
    `SELECT id, channel_name, channel_type, fee_label, provider_name,
            settlement_mode, channel_status, icon_name
     FROM payment_channels
     ORDER BY sort_order ASC, id ASC`
  );
  return rows;
}
