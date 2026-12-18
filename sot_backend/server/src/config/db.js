import mysql from 'mysql2/promise';
import { env } from './env.js';

export const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  decimalNumbers: true,
  charset: 'utf8mb4',
});

/**
 * Menguji konektivitas pool MySQL dengan query ringan SELECT 1.
 */
export async function testDatabaseConnection() {
  const [rows] = await pool.execute('SELECT 1 AS ok');
  return rows[0]?.ok === 1;
}

/**
 * Menjalankan operasi multi-query secara atomik dalam SQL Transaction.
 * Commit jika callback berhasil, rollback jika terjadi error, dan selalu release connection.
 */
export async function withTransaction(callback) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Menutup seluruh koneksi pada pool MySQL secara rapi saat server berhenti.
 */
export async function closeDatabasePool() {
  await pool.end();
}
