import { pool } from '../config/db.js';

const PROGRAM_COLUMNS = `
  p.id, p.title, p.category, p.category_id, p.target_amount,
  COALESCE(don.collected_amount, 0) AS collected_amount,
  p.days_remaining, p.is_unlimited, p.start_date, p.end_date, p.program_status, p.image_url,
  COALESCE(don.donors_count, 0) AS donors_count,
  p.description_text, p.created_by, p.created_at, p.updated_at
`;

// ── PROGRAM CATEGORIES (MASTER KATEGORI) ──────────────────────────────────────

export async function findAllProgramCategories(onlyActive = true) {
  const whereClause = onlyActive ? 'WHERE is_active = 1' : '';
  const [rows] = await pool.execute(
    `SELECT id, name, slug, normalized_name, is_active, created_by, created_at, updated_at
     FROM program_categories
     ${whereClause}
     ORDER BY id ASC`
  );
  return rows;
}

export async function findProgramCategoryById(id) {
  const [rows] = await pool.execute(
    `SELECT id, name, slug, normalized_name, is_active, created_by, created_at, updated_at
     FROM program_categories
     WHERE id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

export async function findProgramCategoryByNormalizedName(normalizedName) {
  const [rows] = await pool.execute(
    `SELECT id, name, slug, normalized_name, is_active, created_by, created_at, updated_at
     FROM program_categories
     WHERE normalized_name = ?
     LIMIT 1`,
    [normalizedName]
  );
  return rows[0] || null;
}

export async function insertProgramCategory({
  name,
  slug,
  normalizedName,
  createdBy = null,
}) {
  const [result] = await pool.execute(
    `INSERT INTO program_categories (name, slug, normalized_name, is_active, created_by)
     VALUES (?, ?, ?, 1, ?)`,
    [name, slug, normalizedName, createdBy]
  );
  return findProgramCategoryById(result.insertId);
}

export async function countProgramsUsingCategory(categoryId, categoryName) {
  const [[row]] = await pool.execute(
    `SELECT COUNT(*) AS cnt
     FROM programs
     WHERE category_id = ? OR LOWER(TRIM(category)) = ?`,
    [categoryId, String(categoryName || '').trim().toLowerCase()]
  );
  return Number(row?.cnt || 0);
}

export async function deleteProgramCategoryById(id) {
  const [result] = await pool.execute(
    'DELETE FROM program_categories WHERE id = ?',
    [id]
  );
  return result.affectedRows > 0;
}

// ── PROGRAMS ──────────────────────────────────────────────────────────────────

/**
 * Mengambil daftar program donasi dengan filter kategori, status, dan pencarian.
 */
export async function findAllPrograms({ category, status, q } = {}) {
  const conditions = [];
  const params = [];

  if (category && category !== 'Semua') {
    conditions.push('LOWER(TRIM(p.category)) = ?');
    params.push(String(category).trim().toLowerCase());
  }
  if (status && status !== 'Semua') {
    conditions.push('p.program_status = ?');
    params.push(status);
  }
  if (q && q.trim() !== '') {
    const like = `%${q.trim()}%`;
    conditions.push('(p.title LIKE ? OR p.description_text LIKE ? OR p.category LIKE ?)');
    params.push(like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.execute(
    `SELECT ${PROGRAM_COLUMNS}
     FROM programs p
     LEFT JOIN (
       SELECT program_id,
              COALESCE(SUM(amount), 0) AS collected_amount,
              COUNT(*) AS donors_count
       FROM donations
       WHERE donation_status = 'Terverifikasi'
       GROUP BY program_id
     ) don ON don.program_id = p.id
     ${whereClause}
     ORDER BY p.created_at DESC, p.id ASC`,
    params
  );
  return rows;
}

/**
 * Mengambil satu program donasi berdasarkan ID.
 */
export async function findProgramById(id, conn = null) {
  const executor = conn || pool;
  const [rows] = await executor.execute(
    `SELECT ${PROGRAM_COLUMNS}
     FROM programs p
     LEFT JOIN (
       SELECT program_id,
              COALESCE(SUM(amount), 0) AS collected_amount,
              COUNT(*) AS donors_count
       FROM donations
       WHERE donation_status = 'Terverifikasi'
       GROUP BY program_id
     ) don ON don.program_id = p.id
     WHERE p.id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

/**
 * Mengambil daftar penyaluran untuk suatu program.
 */
export async function findProgramDistributions(programId) {
  const [rows] = await pool.execute(
    `SELECT id, program_id, recipient_name, mustahik_category, bast_ref,
            beneficiary_count, amount, distribution_date, distribution_status,
            documentation_url, notes_text, validated_by
     FROM distributions
     WHERE program_id = ?
     ORDER BY distribution_date DESC, id DESC`,
    [programId]
  );
  return rows;
}

/**
 * Mengambil daftar donasi terverifikasi & doa donatur untuk detail program publik.
 */
export async function findProgramVerifiedDonations(programId) {
  const [rows] = await pool.execute(
    `SELECT id, donor_name, is_anonymous, amount, transaction_date,
            payment_method, notes_text
     FROM donations
     WHERE program_id = ? AND donation_status = 'Terverifikasi'
     ORDER BY transaction_date DESC`,
    [programId]
  );
  return rows;
}

/**
 * Mengambil ID program terakhir berformat PG-xxx.
 */
export async function findLastProgramId() {
  const [rows] = await pool.execute(
    `SELECT id
     FROM programs
     WHERE id LIKE 'PG-%'
     ORDER BY CAST(SUBSTRING_INDEX(id, '-', -1) AS UNSIGNED) DESC
     LIMIT 1`
  );
  return rows[0]?.id || null;
}

/**
 * Menambahkan program donasi baru.
 */
export async function insertProgram(program) {
  await pool.execute(
    `INSERT INTO programs (
       id, title, category, category_id, target_amount, collected_amount,
       days_remaining, is_unlimited, start_date, end_date, program_status, image_url,
       donors_count, description_text, created_by
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      program.id,
      program.title,
      program.category,
      program.category_id || null,
      program.target_amount,
      program.collected_amount,
      program.days_remaining,
      program.is_unlimited ? 1 : 0,
      program.start_date || null,
      program.end_date || null,
      program.program_status,
      program.image_url,
      program.donors_count,
      program.description_text,
      program.created_by,
    ]
  );
  return findProgramById(program.id);
}

/**
 * Memperbarui data program donasi.
 */
export async function updateProgramById(id, fields) {
  await pool.execute(
    `UPDATE programs
     SET title = ?,
         category = ?,
         category_id = ?,
         target_amount = ?,
         days_remaining = ?,
         is_unlimited = ?,
         start_date = ?,
         end_date = ?,
         program_status = ?,
         image_url = ?,
         description_text = ?
     WHERE id = ?`,
    [
      fields.title,
      fields.category,
      fields.category_id || null,
      fields.target_amount,
      fields.days_remaining,
      fields.is_unlimited ? 1 : 0,
      fields.start_date || null,
      fields.end_date || null,
      fields.program_status,
      fields.image_url,
      fields.description_text,
      id,
    ]
  );
  return findProgramById(id);
}

/**
 * Menghitung jumlah relasi donasi & penyaluran milik program sebelum penghapusan.
 */
export async function countProgramRelations(programId) {
  const [[donationCount]] = await pool.execute(
    'SELECT COUNT(*) AS cnt FROM donations WHERE program_id = ?',
    [programId]
  );
  const [[distributionCount]] = await pool.execute(
    'SELECT COUNT(*) AS cnt FROM distributions WHERE program_id = ?',
    [programId]
  );
  return {
    donationsCount: Number(donationCount.cnt || 0),
    distributionsCount: Number(distributionCount.cnt || 0),
  };
}

/**
 * Menghapus program donasi berdasarkan ID.
 */
export async function deleteProgramById(id) {
  const [result] = await pool.execute('DELETE FROM programs WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

/**
 * Menambah collected_amount & donors_count secara atomik dalam transaksi SQL.
 */
export async function incrementProgramCollected(conn, programId, amount) {
  await conn.execute(
    `UPDATE programs
     SET collected_amount = collected_amount + ?,
         donors_count = donors_count + 1,
         program_status = CASE
           WHEN program_status = 'Aktif' AND (collected_amount + ?) >= target_amount THEN 'Tercapai'
           ELSE program_status
         END
     WHERE id = ?`,
    [amount, amount, programId]
  );
}
