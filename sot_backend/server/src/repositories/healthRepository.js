import { pool } from '../config/db.js';

/**
 * Menjalankan query kesehatan database dan mengambil versi MySQL.
 */
export async function checkDatabaseHealth() {
  const [rows] = await pool.execute('SELECT 1 AS db_ok, VERSION() AS mysql_version');
  return rows[0] || { db_ok: 0, mysql_version: null };
}

/**
 * Mengambil daftar tabel yang tersedia pada skema database aktif.
 */
export async function listDatabaseTables() {
  const [rows] = await pool.query('SHOW TABLES');
  return rows.map((row) => Object.values(row)[0]);
}
