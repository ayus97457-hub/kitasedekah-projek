import { pool } from '../config/db.js';

/**
 * Menyimpan sesi login aktif (jti + hash token) agar dapat dicabut saat logout.
 */
export async function insertUserSession({
  id,
  userId,
  tokenHash,
  userAgent = null,
  ipAddress = null,
  expiresAt,
}) {
  await pool.execute(
    `INSERT INTO user_sessions (
       id, user_id, token_hash, user_agent, ip_address, is_revoked, expires_at
     ) VALUES (?, ?, ?, ?, ?, 0, ?)`,
    [id, userId, tokenHash, userAgent, ipAddress, expiresAt]
  );
}

/**
 * Mencari sesi aktif (belum dicabut dan belum kedaluwarsa) berdasarkan jti.
 */
export async function findActiveSessionById(sessionId) {
  const [rows] = await pool.execute(
    `SELECT id, user_id, token_hash, is_revoked, expires_at
     FROM user_sessions
     WHERE id = ?
       AND is_revoked = 0
       AND expires_at > NOW()
     LIMIT 1`,
    [sessionId]
  );
  return rows[0] || null;
}

/**
 * Mencabut sesi tertentu saat logout.
 */
export async function revokeSessionById(sessionId) {
  const [result] = await pool.execute(
    `UPDATE user_sessions
     SET is_revoked = 1,
         revoked_at = NOW()
     WHERE id = ? AND is_revoked = 0`,
    [sessionId]
  );
  return result.affectedRows > 0;
}

/**
 * Mencabut seluruh sesi aktif milik user tertentu (misal saat ubah password / nonaktif / hapus).
 */
export async function revokeAllSessionsForUser(userId, exceptSessionId = null) {
  if (exceptSessionId) {
    const [result] = await pool.execute(
      `UPDATE user_sessions
       SET is_revoked = 1,
           revoked_at = NOW()
       WHERE user_id = ? AND id <> ? AND is_revoked = 0`,
      [userId, exceptSessionId]
    );
    return result.affectedRows;
  }

  const [result] = await pool.execute(
    `UPDATE user_sessions
     SET is_revoked = 1,
         revoked_at = NOW()
     WHERE user_id = ? AND is_revoked = 0`,
    [userId]
  );
  return result.affectedRows;
}
