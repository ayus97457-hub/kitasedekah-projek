import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { pool } from './db.js';
import { env } from './env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Menginisialisasi skema 12 tabel & seed data awal secara otomatis
 * HANYA ketika database terhubung masih benar-benar kosong (0 tabel).
 */
export async function initializeDatabaseIfEmpty() {
  if (String(process.env.AUTO_INIT_DB || 'true').toLowerCase() === 'false') {
    return { initialized: false, reason: 'disabled' };
  }

  const [existingTables] = await pool.query('SHOW TABLES');
  if (existingTables.length > 0) {
    return { initialized: false, tablesCount: existingTables.length };
  }

  const seedPath = path.resolve(__dirname, 'schemaSeed.sql');
  const rawScript = await fs.readFile(seedPath, 'utf8');
  const sqlScript = rawScript.replace(/^\uFEFF/, '');

  const conn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.database,
    charset: 'utf8mb4',
    multipleStatements: true,
  });

  try {
    await conn.query(sqlScript);
    const [afterTables] = await conn.query('SHOW TABLES');
    console.log(
      `[DB] Auto-init selesai: ${afterTables.length} tabel & data awal berhasil dibuat di '${env.db.database}'.`
    );
    return { initialized: true, tablesCount: afterTables.length };
  } finally {
    await conn.end();
  }
}
