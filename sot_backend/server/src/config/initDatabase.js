// ============================================================================
// DATABASE & MIGRATION UPGRADES
// ============================================================================
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { pool } from './db.js';
import { env } from './env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_CATEGORIES = [
  'Bantuan Pangan',
  'Pendidikan',
  'Infrastruktur',
  'Kemanusiaan',
];

async function hasColumn(tableName, columnName) {
  const [rows] = await pool.execute(
    `SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?
     LIMIT 1`,
    [env.db.database, tableName, columnName]
  );
  return rows[0] || null;
}

async function hasTable(tableName) {
  const [rows] = await pool.execute(
    `SELECT TABLE_NAME
     FROM INFORMATION_SCHEMA.TABLES
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
     LIMIT 1`,
    [env.db.database, tableName]
  );
  return Boolean(rows[0]);
}

/**
 * Memastikan migrasi skema terbaru (super_admin, user_sessions, admin_tasks,
 * program_categories, programs.is_unlimited & end_date) diterapkan secara idempoten
 * baik pada database kosong maupun database eksisting.
 */
export async function ensureSchemaUpgrades() {
  // 1. Pastikan users.user_role mendukung super_admin
  const userRoleCol = await hasColumn('users', 'user_role');
  if (userRoleCol && !String(userRoleCol.COLUMN_TYPE || '').includes('super_admin')) {
    await pool.query(
      `ALTER TABLE users
       MODIFY COLUMN user_role ENUM('super_admin', 'Super Admin', 'Admin Sedekah', 'Admin Konten', 'admin_sedekah', 'admin_konten') NOT NULL`
    );
  }

  // 2. Seed akun super_admin default jika belum ada
  await pool.execute(
    `INSERT IGNORE INTO users (
       id, full_name, email, password_hash, user_role, account_status,
       avatar_url, joined_date, phone_number, address_text, bio_text,
       total_donated, donations_count
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'USR-003',
      'Pengawas Yayasan',
      'superadmin@kitasedekah.id',
      '$2a$10$LP4SeasSmq0XVht4Ftrl6.RZThqbpiwAYpnYK2BIxiDFLQ6yTxUiW',
      'super_admin',
      'Aktif',
      'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=120&q=80',
      '01 Jan 2026',
      '0811-2233-4455',
      'Komplek Yayasan Ponpes Motivator Qur\'an, Ciampea, Kab. Bogor',
      'Super Admin pengelola pengurus, pengawasan tugas admin, dan laporan lintas divisi.',
      0.0,
      0,
    ]
  );

  // 3. Tabel user_sessions untuk pencabutan/invalidasi session JWT saat logout
  if (!(await hasTable('user_sessions'))) {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_sessions (
        id VARCHAR(64) NOT NULL,
        user_id VARCHAR(36) NOT NULL,
        token_hash CHAR(64) NOT NULL,
        user_agent VARCHAR(255) DEFAULT NULL,
        ip_address VARCHAR(64) DEFAULT NULL,
        is_revoked TINYINT(1) NOT NULL DEFAULT 0,
        revoked_at DATETIME DEFAULT NULL,
        expires_at DATETIME NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_user_sessions_user (user_id),
        KEY idx_user_sessions_expires (expires_at),
        CONSTRAINT fk_user_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  // 4. Tabel admin_tasks untuk manajemen tugas/laporan lintas admin oleh super_admin
  if (!(await hasTable('admin_tasks'))) {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS admin_tasks (
        id VARCHAR(36) NOT NULL,
        title VARCHAR(200) NOT NULL,
        description_text TEXT DEFAULT NULL,
        assigned_to VARCHAR(36) DEFAULT NULL,
        assigned_role ENUM('super_admin', 'Admin Sedekah', 'Admin Konten') DEFAULT NULL,
        priority ENUM('Rendah', 'Sedang', 'Tinggi') NOT NULL DEFAULT 'Sedang',
        task_status ENUM('Baru', 'Dikerjakan', 'Selesai') NOT NULL DEFAULT 'Baru',
        due_date DATE DEFAULT NULL,
        report_notes TEXT DEFAULT NULL,
        created_by VARCHAR(36) DEFAULT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_admin_tasks_status (task_status),
        KEY fk_admin_tasks_assigned_to (assigned_to),
        KEY fk_admin_tasks_created_by (created_by),
        CONSTRAINT fk_admin_tasks_assigned_to FOREIGN KEY (assigned_to) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE,
        CONSTRAINT fk_admin_tasks_created_by FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.execute(
      `INSERT IGNORE INTO admin_tasks (
         id, title, description_text, assigned_to, assigned_role, priority, task_status, due_date, report_notes, created_by
       ) VALUES
       ('TSK-001', 'Audit Verifikasi Transfer Mingguan', 'Cocokkan mutasi rekening masuk dan antrean status Menunggu di modul transaksi.', 'USR-001', 'Admin Sedekah', 'Tinggi', 'Dikerjakan', '2027-01-10', 'Menunggu rekonsiliasi 2 transaksi pending.', 'USR-003'),
       ('TSK-002', 'Publikasi Dokumentasi Penyaluran Ciampea', 'Unggah foto dokumentasi penyaluran terbaru dan artikel kabar penerima manfaat.', 'USR-002', 'Admin Konten', 'Sedang', 'Baru', '2027-01-12', 'Draft artikel sudah disiapkan.', 'USR-003')`
    );
  }

  // 5. Tabel master program_categories untuk kategori manual + anti-duplikasi
  if (!(await hasTable('program_categories'))) {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS program_categories (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT,
        name VARCHAR(100) NOT NULL,
        slug VARCHAR(120) NOT NULL,
        normalized_name VARCHAR(100) NOT NULL,
        is_active TINYINT(1) NOT NULL DEFAULT 1,
        created_by VARCHAR(36) DEFAULT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uq_program_categories_normalized (normalized_name),
        UNIQUE KEY uq_program_categories_slug (slug),
        KEY fk_program_categories_created_by (created_by),
        CONSTRAINT fk_program_categories_created_by FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL ON UPDATE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  for (const catName of DEFAULT_CATEGORIES) {
    const normalized = catName.trim().replace(/\s+/g, ' ').toLowerCase();
    const slug = normalized.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    await pool.execute(
      `INSERT IGNORE INTO program_categories (name, slug, normalized_name, is_active)
       VALUES (?, ?, ?, 1)`,
      [catName, slug, normalized]
    );
  }

  // 6. Upgrade kolom tabel programs: category VARCHAR(100), category_id, is_unlimited, end_date, days_remaining nullable
  const categoryCol = await hasColumn('programs', 'category');
  if (categoryCol && String(categoryCol.COLUMN_TYPE || '').toLowerCase().startsWith('enum')) {
    await pool.query(
      `ALTER TABLE programs MODIFY COLUMN category VARCHAR(100) NOT NULL`
    );
  }

  if (!(await hasColumn('programs', 'category_id'))) {
    await pool.query(
      `ALTER TABLE programs ADD COLUMN category_id INT UNSIGNED DEFAULT NULL AFTER category`
    );
    await pool.query(
      `ALTER TABLE programs ADD KEY fk_programs_category (category_id)`
    );
    await pool.query(
      `ALTER TABLE programs ADD CONSTRAINT fk_programs_category FOREIGN KEY (category_id) REFERENCES program_categories (id) ON DELETE SET NULL ON UPDATE CASCADE`
    );
  }

  if (!(await hasColumn('programs', 'is_unlimited'))) {
    await pool.query(
      `ALTER TABLE programs ADD COLUMN is_unlimited TINYINT(1) NOT NULL DEFAULT 0 AFTER days_remaining`
    );
  }

  if (!(await hasColumn('programs', 'start_date'))) {
    await pool.query(
      `ALTER TABLE programs ADD COLUMN start_date DATE DEFAULT NULL AFTER is_unlimited`
    );
    await pool.query(
      `UPDATE programs SET start_date = DATE(created_at) WHERE start_date IS NULL`
    );
  }

  if (!(await hasColumn('programs', 'end_date'))) {
    await pool.query(
      `ALTER TABLE programs ADD COLUMN end_date DATE DEFAULT NULL AFTER start_date`
    );
  }

  const daysCol = await hasColumn('programs', 'days_remaining');
  if (daysCol && String(daysCol.IS_NULLABLE || '').toUpperCase() === 'NO') {
    await pool.query(
      `ALTER TABLE programs MODIFY COLUMN days_remaining INT UNSIGNED DEFAULT NULL`
    );
  }

  // Sinkronkan category_id untuk program existing yang belum ter-link
  await pool.query(`
    UPDATE programs p
    JOIN program_categories pc ON pc.normalized_name = LOWER(TRIM(p.category))
    SET p.category_id = pc.id
    WHERE p.category_id IS NULL
  `);
}

/**
 * Menginisialisasi skema tabel & seed data awal secara otomatis
 * ketika database terhubung masih kosong (0 tabel), lalu memastikan migrasi skema terbaru.
 */
export async function initializeDatabaseIfEmpty() {
  if (String(process.env.AUTO_INIT_DB || 'true').toLowerCase() === 'false') {
    return { initialized: false, reason: 'disabled' };
  }

  const [existingTables] = await pool.query('SHOW TABLES');
  if (existingTables.length === 0) {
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
    } finally {
      await conn.end();
    }
  }

  await ensureSchemaUpgrades();
  const [finalTables] = await pool.query('SHOW TABLES');
  return { initialized: existingTables.length === 0, tablesCount: finalTables.length };
}
