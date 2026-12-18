import { pool } from '../config/db.js';

const USER_PUBLIC_COLUMNS = `
  id, full_name, email, user_role, account_status, avatar_url,
  joined_date, phone_number, address_text, bio_text,
  total_donated, donations_count, created_at, updated_at
`;

/**
 * Mengambil seluruh akun pengurus internal dengan filter pencarian opsional.
 */
export async function findAllUsers(search = '') {
  const trimmed = search.trim();
  if (trimmed) {
    const like = `%${trimmed}%`;
    const [rows] = await pool.execute(
      `SELECT ${USER_PUBLIC_COLUMNS}
       FROM users
       WHERE full_name LIKE ? OR email LIKE ? OR user_role LIKE ? OR phone_number LIKE ?
       ORDER BY created_at DESC, id ASC`,
      [like, like, like, like]
    );
    return rows;
  }

  const [rows] = await pool.execute(
    `SELECT ${USER_PUBLIC_COLUMNS}
     FROM users
     ORDER BY created_at DESC, id ASC`
  );
  return rows;
}

/**
 * Mengambil satu akun pengurus berdasarkan ID (tanpa password_hash).
 */
export async function findUserById(id) {
  const [rows] = await pool.execute(
    `SELECT ${USER_PUBLIC_COLUMNS}
     FROM users
     WHERE id = ?
     LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

/**
 * Mengambil ID pengurus terakhir dengan format USR-xxx untuk generasi ID baru.
 */
export async function findLastUserId() {
  const [rows] = await pool.execute(
    `SELECT id
     FROM users
     WHERE id LIKE 'USR-%'
     ORDER BY CAST(SUBSTRING_INDEX(id, '-', -1) AS UNSIGNED) DESC
     LIMIT 1`
  );
  return rows[0]?.id || null;
}

/**
 * Menyimpan akun pengurus baru.
 */
export async function insertUser(userData) {
  await pool.execute(
    `INSERT INTO users (
       id, full_name, email, password_hash, user_role, account_status,
       avatar_url, joined_date, phone_number, address_text, bio_text,
       total_donated, donations_count
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userData.id,
      userData.full_name,
      userData.email,
      userData.password_hash,
      userData.user_role,
      userData.account_status,
      userData.avatar_url,
      userData.joined_date,
      userData.phone_number,
      userData.address_text,
      userData.bio_text,
      userData.total_donated,
      userData.donations_count,
    ]
  );
  return findUserById(userData.id);
}

/**
 * Memperbarui profil akun pengurus.
 */
export async function updateUserById(id, fields) {
  await pool.execute(
    `UPDATE users
     SET full_name = ?,
         email = ?,
         user_role = ?,
         account_status = ?,
         avatar_url = ?,
         phone_number = ?,
         address_text = ?,
         bio_text = ?
     WHERE id = ?`,
    [
      fields.full_name,
      fields.email,
      fields.user_role,
      fields.account_status,
      fields.avatar_url,
      fields.phone_number,
      fields.address_text,
      fields.bio_text,
      id,
    ]
  );
  return findUserById(id);
}

/**
 * Memperbarui status aktif/nonaktif akun pengurus.
 */
export async function updateUserStatusById(id, status) {
  await pool.execute(
    `UPDATE users
     SET account_status = ?
     WHERE id = ?`,
    [status, id]
  );
  return findUserById(id);
}

/**
 * Menghapus akun pengurus berdasarkan ID.
 */
export async function deleteUserById(id) {
  const [result] = await pool.execute('DELETE FROM users WHERE id = ?', [id]);
  return result.affectedRows > 0;
}
