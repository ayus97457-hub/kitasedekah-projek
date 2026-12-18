import { pool } from '../config/db.js';

/**
 * Mencari akun pengurus berdasarkan email (termasuk password_hash untuk proses login).
 */
export async function findAuthUserByEmail(email) {
  const [rows] = await pool.execute(
    `SELECT id, full_name, email, password_hash, user_role, account_status,
            avatar_url, joined_date, phone_number, address_text, bio_text,
            total_donated, donations_count
     FROM users
     WHERE email = ?
     LIMIT 1`,
    [email]
  );
  return rows[0] || null;
}

/**
 * Mencari hash password pengurus berdasarkan ID untuk validasi ubah kata sandi.
 */
export async function findUserCredentialsById(userId) {
  const [rows] = await pool.execute(
    `SELECT id, password_hash, account_status
     FROM users
     WHERE id = ?
     LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

/**
 * Memperbarui password_hash akun pengurus.
 */
export async function updateUserPasswordHash(userId, passwordHash) {
  const [result] = await pool.execute(
    `UPDATE users
     SET password_hash = ?
     WHERE id = ?`,
    [passwordHash, userId]
  );
  return result.affectedRows > 0;
}
