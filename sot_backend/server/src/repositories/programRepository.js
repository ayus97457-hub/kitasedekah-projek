import { pool } from '../config/db.js';

/**
 * Mengambil daftar program donasi dengan filter kategori, status, dan pencarian.
 */
export async function findAllPrograms({ category, status, q } = {}) {
  const conditions = [];
  const params = [];

  if (category && category !== 'Semua') {
    conditions.push('category = ?');
    params.push(category);
  }
  if (status && status !== 'Semua') {
    conditions.push('program_status = ?');
    params.push(status);
  }
  if (q && q.trim() !== '') {
    const like = `%${q.trim()}%`;
    conditions.push('(title LIKE ? OR description_text LIKE ? OR category LIKE ?)');
    params.push(like, like, like);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.execute(
    `SELECT id, title, category, target_amount, collected_amount,
            days_remaining, program_status, image_url, donors_count,
            description_text, created_by, created_at, updated_at
     FROM programs
     ${whereClause}
     ORDER BY created_at DESC, id ASC`,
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
    `SELECT id, title, category, target_amount, collected_amount,
            days_remaining, program_status, image_url, donors_count,
            description_text, created_by, created_at, updated_at
     FROM programs
     WHERE id = ?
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
       id, title, category, target_amount, collected_amount,
       days_remaining, program_status, image_url, donors_count,
       description_text, created_by
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      program.id,
      program.title,
      program.category,
      program.target_amount,
      program.collected_amount,
      program.days_remaining,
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
         target_amount = ?,
         days_remaining = ?,
         program_status = ?,
         image_url = ?,
         description_text = ?
     WHERE id = ?`,
    [
      fields.title,
      fields.category,
      fields.target_amount,
      fields.days_remaining,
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
