-- ============================================================================
-- SOT DATABASE & DEMO SEED DATA — KITASEDEKAH.ID
-- Judul Proyek: Sistem Informasi Manajemen Platform Sedekah Berbasis Web
--               dengan Payment Gateway Menggunakan React Vite dan Metode
--               Prototyping pada Komunitas KitaSedekah.id Ciampea Kab. Bogor
-- Entitas Pengayom: Yayasan Pondok Pesantren Motivator Qur'an Islamic Boarding School
-- Target RDBMS: MySQL 8.0+ (InnoDB, utf8mb4_unicode_ci)
-- Sumber Konversi: src/data.js (Frontend Prototype) + Tabel Operasional
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `kitasedekah_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `kitasedekah_db`;

-- ============================================================================
-- 1. TABEL OPERASIONAL: USERS (Admin Pengurus Internal — RBAC)
--    Sumber Frontend: adminUsers / initialUsers di src/data.js
-- ============================================================================
CREATE TABLE IF NOT EXISTS `users` (
  `id` VARCHAR(36) NOT NULL,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(120) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL COMMENT 'Bcrypt hash (demo password: demo123)',
  `user_role` ENUM('super_admin', 'Super Admin', 'Admin Sedekah', 'Admin Konten', 'admin_sedekah', 'admin_konten') NOT NULL,
  `account_status` ENUM('Aktif', 'Nonaktif') NOT NULL DEFAULT 'Aktif',
  `avatar_url` TEXT DEFAULT NULL,
  `joined_date` VARCHAR(30) DEFAULT NULL,
  `phone_number` VARCHAR(30) DEFAULT NULL,
  `address_text` TEXT DEFAULT NULL,
  `bio_text` TEXT DEFAULT NULL,
  `total_donated` DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  `donations_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_role_status` (`user_role`, `account_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 2. TABEL CRM DONATUR TAMU: DONORS (Donatur Tanpa Login / Guest CRM)
--    Sumber Frontend: seedDonors di src/data.js
-- ============================================================================
CREATE TABLE IF NOT EXISTS `donors` (
  `id` VARCHAR(36) NOT NULL,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(120) DEFAULT NULL,
  `donor_role` VARCHAR(60) NOT NULL DEFAULT 'Donatur (Tamu/Guest)',
  `donor_status` ENUM('Aktif', 'Nonaktif') NOT NULL DEFAULT 'Aktif',
  `avatar_url` TEXT DEFAULT NULL,
  `joined_date` VARCHAR(30) DEFAULT NULL,
  `phone_number` VARCHAR(30) DEFAULT NULL,
  `address_text` TEXT DEFAULT NULL,
  `bio_text` TEXT DEFAULT NULL,
  `total_donated` DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  `donations_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_donors_phone` (`phone_number`),
  KEY `idx_donors_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 3. TABEL MASTER KANAL PEMBAYARAN: PAYMENT_CHANNELS
--    Sumber Frontend: paymentChannels di src/data.js
-- ============================================================================
CREATE TABLE IF NOT EXISTS `payment_channels` (
  `id` VARCHAR(50) NOT NULL,
  `channel_name` VARCHAR(100) NOT NULL,
  `channel_type` VARCHAR(80) NOT NULL,
  `fee_label` VARCHAR(50) NOT NULL DEFAULT 'Rp 0',
  `provider_name` VARCHAR(120) NOT NULL,
  `settlement_mode` VARCHAR(80) NOT NULL DEFAULT 'Otomatis Real-time',
  `channel_status` ENUM('Online', 'Maintenance', 'Offline') NOT NULL DEFAULT 'Online',
  `icon_name` VARCHAR(50) NOT NULL DEFAULT 'CreditCard',
  `sort_order` INT UNSIGNED NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 3B. TABEL MASTER KATEGORI PROGRAM: PROGRAM_CATEGORIES
-- ============================================================================
CREATE TABLE IF NOT EXISTS `program_categories` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `slug` VARCHAR(120) NOT NULL,
  `normalized_name` VARCHAR(100) NOT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_by` VARCHAR(36) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_program_categories_normalized` (`normalized_name`),
  UNIQUE KEY `uq_program_categories_slug` (`slug`),
  KEY `fk_program_categories_created_by` (`created_by`),
  CONSTRAINT `fk_program_categories_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 4. TABEL MASTER PROGRAM DONASI: PROGRAMS
--    Sumber Frontend: programs di src/data.js
-- ============================================================================
CREATE TABLE IF NOT EXISTS `programs` (
  `id` VARCHAR(36) NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `category` VARCHAR(100) NOT NULL,
  `category_id` INT UNSIGNED DEFAULT NULL,
  `target_amount` DECIMAL(15, 2) NOT NULL,
  `collected_amount` DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  `days_remaining` INT UNSIGNED DEFAULT NULL,
  `is_unlimited` TINYINT(1) NOT NULL DEFAULT 0,
  `start_date` DATE DEFAULT NULL,
  `end_date` DATE DEFAULT NULL,
  `program_status` ENUM('Draft', 'Aktif', 'Tercapai', 'Ditutup') NOT NULL DEFAULT 'Aktif',
  `image_url` LONGTEXT DEFAULT NULL,
  `donors_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `description_text` TEXT NOT NULL,
  `created_by` VARCHAR(36) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_programs_cat_status` (`category`, `program_status`),
  KEY `fk_programs_category` (`category_id`),
  KEY `fk_programs_created_by` (`created_by`),
  CONSTRAINT `fk_programs_category` FOREIGN KEY (`category_id`) REFERENCES `program_categories` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_programs_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 5. TABEL TRANSAKSI DONASI & PAYMENT GATEWAY: DONATIONS
--    Sumber Frontend: donations di src/data.js
-- ============================================================================
CREATE TABLE IF NOT EXISTS `donations` (
  `id` VARCHAR(50) NOT NULL,
  `program_id` VARCHAR(36) NOT NULL,
  `donor_id` VARCHAR(36) DEFAULT NULL,
  `donor_name` VARCHAR(150) NOT NULL,
  `donor_phone` VARCHAR(100) DEFAULT NULL,
  `is_anonymous` TINYINT(1) NOT NULL DEFAULT 0,
  `wa_notified` TINYINT(1) NOT NULL DEFAULT 0,
  `amount` DECIMAL(15, 2) NOT NULL,
  `transaction_date` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `payment_method` VARCHAR(100) NOT NULL,
  `channel_id` VARCHAR(50) DEFAULT NULL,
  `gateway_ref` VARCHAR(100) DEFAULT NULL,
  `gateway_status` ENUM('Pending', 'Settlement', 'Expired', 'Deny', 'Manual') NOT NULL DEFAULT 'Pending',
  `donation_status` ENUM('Menunggu', 'Terverifikasi', 'Ditolak') NOT NULL DEFAULT 'Menunggu',
  `rejection_reason` VARCHAR(255) DEFAULT NULL,
  `proof_image_url` LONGTEXT DEFAULT NULL,
  `notes_text` TEXT DEFAULT NULL,
  `verified_by` VARCHAR(36) DEFAULT NULL,
  `verified_at` DATETIME DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_donations_gateway_ref` (`gateway_ref`),
  KEY `idx_donations_status` (`donation_status`),
  KEY `idx_donations_program` (`program_id`),
  KEY `fk_donations_donor` (`donor_id`),
  KEY `fk_donations_channel` (`channel_id`),
  KEY `fk_donations_verified_by` (`verified_by`),
  CONSTRAINT `fk_donations_program` FOREIGN KEY (`program_id`) REFERENCES `programs` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_donations_donor` FOREIGN KEY (`donor_id`) REFERENCES `donors` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_donations_channel` FOREIGN KEY (`channel_id`) REFERENCES `payment_channels` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_donations_verified_by` FOREIGN KEY (`verified_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 6. TABEL PENYALURAN DANA & BAST MUSTAHIK: DISTRIBUTIONS
--    Sumber Frontend: distributions di src/data.js
-- ============================================================================
CREATE TABLE IF NOT EXISTS `distributions` (
  `id` VARCHAR(50) NOT NULL,
  `program_id` VARCHAR(36) NOT NULL,
  `recipient_name` VARCHAR(200) NOT NULL,
  `mustahik_category` VARCHAR(100) NOT NULL,
  `bast_ref` VARCHAR(100) NOT NULL,
  `beneficiary_count` INT UNSIGNED NOT NULL DEFAULT 1,
  `amount` DECIMAL(15, 2) NOT NULL,
  `distribution_date` DATE NOT NULL,
  `distribution_status` ENUM('Tersalurkan', 'Direncanakan') NOT NULL DEFAULT 'Tersalurkan',
  `documentation_url` LONGTEXT DEFAULT NULL,
  `notes_text` TEXT DEFAULT NULL,
  `validated_by` VARCHAR(180) NOT NULL DEFAULT 'Yayasan Pondok Pesantren Motivator Qur''an',
  `created_by` VARCHAR(36) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_distributions_bast` (`bast_ref`),
  KEY `idx_distributions_program_cat` (`program_id`, `mustahik_category`),
  KEY `fk_distributions_created_by` (`created_by`),
  CONSTRAINT `fk_distributions_program` FOREIGN KEY (`program_id`) REFERENCES `programs` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_distributions_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 7. TABEL GALERI FOTO KEGIATAN LAPANGAN: ACTIVITIES
--    Sumber Frontend: activities di src/data.js + GaleriFoto.jsx
-- ============================================================================
CREATE TABLE IF NOT EXISTS `activities` (
  `id` VARCHAR(50) NOT NULL,
  `program_id` VARCHAR(36) DEFAULT NULL,
  `title` VARCHAR(200) NOT NULL,
  `activity_date` DATE NOT NULL,
  `location_name` VARCHAR(150) NOT NULL,
  `image_url` LONGTEXT NOT NULL,
  `description_text` TEXT NOT NULL,
  `activity_status` ENUM('Aktif', 'Arsip') NOT NULL DEFAULT 'Aktif',
  `created_by` VARCHAR(36) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_activities_status` (`activity_status`),
  KEY `fk_activities_program` (`program_id`),
  KEY `fk_activities_created_by` (`created_by`),
  CONSTRAINT `fk_activities_program` FOREIGN KEY (`program_id`) REFERENCES `programs` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_activities_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 8. TABEL BERITA & CERITA DAKWAH: ARTICLES
--    Sumber Frontend: articles di src/data.js + BeritaCerita.jsx
-- ============================================================================
CREATE TABLE IF NOT EXISTS `articles` (
  `id` VARCHAR(50) NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `category` ENUM('Kabar Penyaluran', 'Inspirasi', 'Kisah Penerima', 'Pengumuman') NOT NULL,
  `author_name` VARCHAR(120) NOT NULL,
  `author_id` VARCHAR(36) DEFAULT NULL,
  `published_date` DATE NOT NULL,
  `article_status` ENUM('Terbit', 'Draft') NOT NULL DEFAULT 'Terbit',
  `image_url` LONGTEXT DEFAULT NULL,
  `summary_text` TEXT NOT NULL,
  `content_body` LONGTEXT NOT NULL,
  `view_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_articles_cat_status` (`category`, `article_status`),
  KEY `fk_articles_author` (`author_id`),
  CONSTRAINT `fk_articles_author` FOREIGN KEY (`author_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 9. TABEL TANYA JAWAB PUBLIK: FAQS
--    Sumber Frontend: faqs di src/data.js
-- ============================================================================
CREATE TABLE IF NOT EXISTS `faqs` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `question_text` VARCHAR(255) NOT NULL,
  `answer_text` TEXT NOT NULL,
  `sort_order` INT UNSIGNED NOT NULL DEFAULT 1,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_faqs_active_order` (`is_active`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 10. TABEL OPERASIONAL KONFIGURASI PLATFORM: PLATFORM_CONFIGS
--     Menyimpan identitas resmi komunitas, legalitas pesantren, & gateway
-- ============================================================================
CREATE TABLE IF NOT EXISTS `platform_configs` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `config_key` VARCHAR(100) NOT NULL,
  `config_value` TEXT NOT NULL,
  `config_group` ENUM('organization', 'payment_gateway', 'whatsapp', 'system') NOT NULL DEFAULT 'system',
  `description_text` VARCHAR(255) DEFAULT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_platform_configs_key` (`config_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 11. TABEL HISTORI WEBHOOK PAYMENT GATEWAY: WEBHOOK_LOGS
--     Sumber Frontend: webhookLogs di TransactionsGatewayModule.jsx
-- ============================================================================
CREATE TABLE IF NOT EXISTS `webhook_logs` (
  `id` VARCHAR(50) NOT NULL,
  `donation_id` VARCHAR(50) DEFAULT NULL,
  `event_name` VARCHAR(80) NOT NULL,
  `gateway_ref` VARCHAR(100) NOT NULL,
  `payment_method` VARCHAR(100) NOT NULL,
  `amount` DECIMAL(15, 2) NOT NULL,
  `http_status_code` INT UNSIGNED NOT NULL DEFAULT 200,
  `payload_json` JSON DEFAULT NULL,
  `received_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_webhook_donation` (`donation_id`),
  CONSTRAINT `fk_webhook_donation` FOREIGN KEY (`donation_id`) REFERENCES `donations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 12. TABEL HISTORI NOTIFIKASI WHATSAPP: WHATSAPP_LOGS
--     Sumber Frontend: Modal Notifikasi WA di TransactionsGatewayModule.jsx
-- ============================================================================
CREATE TABLE IF NOT EXISTS `whatsapp_logs` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `donation_id` VARCHAR(50) DEFAULT NULL,
  `recipient_phone` VARCHAR(30) NOT NULL,
  `template_type` ENUM('receipt', 'reminder', 'distribution') NOT NULL,
  `message_body` TEXT NOT NULL,
  `delivery_status` ENUM('Sent', 'Failed', 'Pending') NOT NULL DEFAULT 'Sent',
  `gateway_provider` VARCHAR(80) NOT NULL DEFAULT 'Fonnte API Sandbox',
  `response_payload` TEXT DEFAULT NULL,
  `sent_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_wa_logs_donation` (`donation_id`),
  CONSTRAINT `fk_wa_logs_donation` FOREIGN KEY (`donation_id`) REFERENCES `donations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 13. TABEL SESI AUTENTIKASI: USER_SESSIONS (Token/Session Revocation)
-- ============================================================================
CREATE TABLE IF NOT EXISTS `user_sessions` (
  `id` VARCHAR(64) NOT NULL,
  `user_id` VARCHAR(36) NOT NULL,
  `token_hash` CHAR(64) NOT NULL,
  `user_agent` VARCHAR(255) DEFAULT NULL,
  `ip_address` VARCHAR(64) DEFAULT NULL,
  `is_revoked` TINYINT(1) NOT NULL DEFAULT 0,
  `revoked_at` DATETIME DEFAULT NULL,
  `expires_at` DATETIME NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_user_sessions_user` (`user_id`),
  KEY `idx_user_sessions_expires` (`expires_at`),
  CONSTRAINT `fk_user_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 14. TABEL TUGAS & LAPORAN LINTAS ADMIN: ADMIN_TASKS (Super Admin)
-- ============================================================================
CREATE TABLE IF NOT EXISTS `admin_tasks` (
  `id` VARCHAR(36) NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `description_text` TEXT DEFAULT NULL,
  `assigned_to` VARCHAR(36) DEFAULT NULL,
  `assigned_role` ENUM('super_admin', 'Admin Sedekah', 'Admin Konten') DEFAULT NULL,
  `priority` ENUM('Rendah', 'Sedang', 'Tinggi') NOT NULL DEFAULT 'Sedang',
  `task_status` ENUM('Baru', 'Dikerjakan', 'Selesai') NOT NULL DEFAULT 'Baru',
  `due_date` DATE DEFAULT NULL,
  `report_notes` TEXT DEFAULT NULL,
  `created_by` VARCHAR(36) DEFAULT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_admin_tasks_status` (`task_status`),
  KEY `fk_admin_tasks_assigned_to` (`assigned_to`),
  KEY `fk_admin_tasks_created_by` (`created_by`),
  CONSTRAINT `fk_admin_tasks_assigned_to` FOREIGN KEY (`assigned_to`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_admin_tasks_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ============================================================================
-- SEED DATA DUMMY RESMI (KONVERSI 100% DARI src/data.js + OPERASIONAL)
-- ============================================================================

-- 1. SEED USERS (3 Aktor Pengurus Resmi — password demo: 'demo123')
-- Catatan: bcrypt hash di bawah adalah valid format bcrypt cost 10 untuk 'demo123'
INSERT INTO `users` (`id`, `full_name`, `email`, `password_hash`, `user_role`, `account_status`, `avatar_url`, `joined_date`, `phone_number`, `address_text`, `bio_text`, `total_donated`, `donations_count`) VALUES
('USR-001', 'Ahmad Fauzi', 'ahmad.fauzi@kitasedekah.id', '$2a$10$LP4SeasSmq0XVht4Ftrl6.RZThqbpiwAYpnYK2BIxiDFLQ6yTxUiW', 'Admin Sedekah', 'Aktif', 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=120&q=80', '12 Jan 2025', '0812-3456-7890', 'Jl. Merdeka No. 45, Bogor Tengah, Jawa Barat', 'Pengelola program kampanye donasi, verifikasi transaksi pembayaran, dan laporan kas sedekah.', 750000.00, 3),
('USR-002', 'Budi Santoso', 'budi.santoso@kitasedekah.id', '$2a$10$LP4SeasSmq0XVht4Ftrl6.RZThqbpiwAYpnYK2BIxiDFLQ6yTxUiW', 'Admin Konten', 'Aktif', 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=120&q=80', '15 Mei 2025', '0819-7766-5544', 'Jl. Sukajadi No. 88, Cibinong, Bogor', 'Pengelola konten publikasi, artikel kabar penyaluran, dokumentasi lapangan, dan media sosial yayasan.', 250000.00, 1),
('USR-003', 'Pengawas Yayasan', 'superadmin@kitasedekah.id', '$2a$10$LP4SeasSmq0XVht4Ftrl6.RZThqbpiwAYpnYK2BIxiDFLQ6yTxUiW', 'super_admin', 'Aktif', 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=120&q=80', '01 Jan 2026', '0811-2233-4455', 'Komplek Yayasan Ponpes Motivator Qur''an, Ciampea, Kab. Bogor', 'Super Admin pengelola pengurus, pengawasan tugas admin, dan laporan lintas divisi.', 0.00, 0)
ON DUPLICATE KEY UPDATE `full_name` = VALUES(`full_name`);

-- 1B. SEED PROGRAM CATEGORIES
INSERT INTO `program_categories` (`id`, `name`, `slug`, `normalized_name`, `is_active`, `created_by`) VALUES
(1, 'Bantuan Pangan', 'bantuan-pangan', 'bantuan pangan', 1, 'USR-002'),
(2, 'Pendidikan', 'pendidikan', 'pendidikan', 1, 'USR-002'),
(3, 'Infrastruktur', 'infrastruktur', 'infrastruktur', 1, 'USR-002'),
(4, 'Kemanusiaan', 'kemanusiaan', 'kemanusiaan', 1, 'USR-002')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

-- 2. SEED DONORS (CRM Donatur Tamu)
INSERT INTO `donors` (`id`, `full_name`, `email`, `donor_role`, `donor_status`, `avatar_url`, `joined_date`, `phone_number`, `address_text`, `bio_text`, `total_donated`, `donations_count`) VALUES
('DON-001', 'Nadia Putri', 'nadia.putri@gmail.com', 'Donatur (Tamu/Guest)', 'Aktif', 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=120&q=80', '16 Okt 2026', '0857-1234-9988', 'Perumahan Yasmin Sektor 3, Bogor Barat', 'Donatur rutin sedekah paket pangan dhuafa dan beasiswa santri tahfidz Qur’an (Donasi langsung tanpa login).', 850000.00, 4),
('DON-002', 'Rizky Maulana', 'rizky.m@yahoo.com', 'Donatur (Tamu/Guest)', 'Aktif', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&q=80', '10 Sep 2026', '0812-9988-7766', 'Jl. Surya Kencana No. 70, Bogor', 'Donatur program air bersih dan infrastruktur sanitasi desa (Donasi langsung tanpa login).', 400000.00, 2)
ON DUPLICATE KEY UPDATE `full_name` = VALUES(`full_name`);

-- 3. SEED PAYMENT CHANNELS
INSERT INTO `payment_channels` (`id`, `channel_name`, `channel_type`, `fee_label`, `provider_name`, `settlement_mode`, `channel_status`, `icon_name`, `sort_order`) VALUES
('qris', 'QRIS Dinamis', 'Instant QR / E-Wallet', 'Rp 0', 'Payment Gateway Sandbox (Midtrans/Xendit)', 'Otomatis Real-time', 'Online', 'QrCode', 1),
('bca_va', 'BCA Virtual Account', 'Bank Transfer (VA)', 'Rp 0', 'Payment Gateway Sandbox (Midtrans/Xendit)', 'Otomatis Real-time', 'Online', 'Landmark', 2),
('mandiri_va', 'Mandiri Virtual Account', 'Bank Transfer (VA)', 'Rp 0', 'Payment Gateway Sandbox (Midtrans/Xendit)', 'Otomatis Real-time', 'Online', 'Landmark', 3),
('bri_va', 'BRI Virtual Account', 'Bank Transfer (VA)', 'Rp 0', 'Payment Gateway Sandbox (Midtrans/Xendit)', 'Otomatis Real-time', 'Online', 'Landmark', 4),
('gopay', 'GoPay / ShopeePay', 'E-Wallet Direct', 'Rp 0', 'Payment Gateway Sandbox (Midtrans/Xendit)', 'Otomatis Real-time', 'Online', 'CreditCard', 5)
ON DUPLICATE KEY UPDATE `channel_name` = VALUES(`channel_name`);

-- 4. SEED PROGRAMS
INSERT INTO `programs` (`id`, `title`, `category`, `category_id`, `target_amount`, `collected_amount`, `days_remaining`, `is_unlimited`, `start_date`, `end_date`, `program_status`, `image_url`, `donors_count`, `description_text`, `created_by`) VALUES
('PG-001', 'Paket Pangan untuk Keluarga', 'Bantuan Pangan', 1, 25000000.00, 18450000.00, 8, 0, CURDATE(), DATE_ADD(CURDATE(), INTERVAL 8 DAY), 'Aktif', 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85', 148, 'Penyaluran paket bahan pokok bergizi untuk 100+ keluarga dhuafa dan prasejahtera di pelosok Jawa Barat guna menjamin ketersediaan pangan bergizi.', 'USR-002'),
('PG-002', 'Beasiswa Santri Penghafal Qur’an', 'Pendidikan', 2, 40000000.00, 27600000.00, 14, 0, CURDATE(), DATE_ADD(CURDATE(), INTERVAL 14 DAY), 'Aktif', 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=900&q=85', 216, 'Bantuan biaya SPP, fasilitas asrama, dan perlengkapan belajar santri yatim dhuafa penghafal Al-Qur’an di pesantren pedesaan binaan.', 'USR-002'),
('PG-003', 'Air Bersih untuk Desa Harapan', 'Infrastruktur', 3, 30000000.00, 30000000.00, 0, 0, CURDATE(), NULL, 'Tercapai', 'https://images.unsplash.com/photo-1538300342682-cf57afb97285?auto=format&fit=crop&w=900&q=85', 189, 'Pengeboran sumur sedalam 40 meter, pemasangan pipa jaringan, dan instalasi tandon air komunal untuk 150 KK di kawasan rawan kekeringan.', 'USR-002'),
('PG-004', 'Layanan Medis Keliling Dhuafa', 'Kemanusiaan', 4, 20000000.00, 9800000.00, 21, 0, CURDATE(), DATE_ADD(CURDATE(), INTERVAL 21 DAY), 'Aktif', 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=900&q=85', 94, 'Pemeriksaan kesehatan gratis, pengobatan dasar, dan konsultasi dokter bagi lansia serta anak-anak di daerah pelosok yang sulit akses puskesmas.', 'USR-002')
ON DUPLICATE KEY UPDATE `title` = VALUES(`title`);

-- 5. SEED DONATIONS
INSERT INTO `donations` (`id`, `program_id`, `donor_id`, `donor_name`, `donor_phone`, `is_anonymous`, `wa_notified`, `amount`, `transaction_date`, `payment_method`, `channel_id`, `gateway_ref`, `gateway_status`, `donation_status`, `notes_text`, `verified_by`, `verified_at`) VALUES
('KS-24081', 'PG-001', 'DON-001', 'Nadia Putri', '0812-9844-1290', 0, 0, 250000.00, '2026-10-16 14:28:00', 'BCA Virtual Account', 'bca_va', 'PGW-BCA-948102', 'Pending', 'Menunggu', 'Semoga berkah untuk keluarga penerima', NULL, NULL),
('KS-24080', 'PG-002', NULL, 'Hamba Allah', '0813-8822-7711', 1, 1, 500000.00, '2026-10-16 13:52:00', 'QRIS Dinamis', 'qris', 'PGW-QRS-882319', 'Settlement', 'Terverifikasi', 'Untuk beasiswa adik-adik santri tercinta', 'USR-001', '2026-10-16 13:52:30'),
('KS-24079', 'PG-001', 'DON-002', 'Rizky Maulana', '0857-1920-3344', 0, 1, 100000.00, '2026-10-16 12:40:00', 'Mandiri Virtual Account', 'mandiri_va', 'PGW-MND-771239', 'Settlement', 'Terverifikasi', 'Bismillah berkah', 'USR-001', '2026-10-16 12:41:00'),
('KS-24078', 'PG-003', NULL, 'Anonim', '0878-4455-6677', 1, 0, 150000.00, '2026-10-15 19:14:00', 'GoPay / ShopeePay', 'gopay', 'PGW-GPY-661021', 'Expired', 'Ditolak', 'Waktu pembayaran kedaluwarsa', NULL, NULL),
('KS-24077', 'PG-002', NULL, 'Siti Rahmah', '0812-7788-9900', 0, 1, 1000000.00, '2026-10-15 17:02:00', 'BCA Virtual Account', 'bca_va', 'PGW-BCA-551980', 'Settlement', 'Terverifikasi', 'Sedekah atas nama orang tua', 'USR-001', '2026-10-15 17:05:00'),
('KS-24076', 'PG-004', NULL, 'Ahmad Fauzi', '0819-3322-1100', 0, 0, 300000.00, '2026-10-15 10:15:00', 'QRIS Dinamis', 'qris', 'PGW-QRS-440912', 'Pending', 'Menunggu', 'Semoga lekas sembuh para dhuafa', NULL, NULL)
ON DUPLICATE KEY UPDATE `donation_status` = VALUES(`donation_status`);

-- 6. SEED DISTRIBUTIONS (PENYALURAN & BAST)
INSERT INTO `distributions` (`id`, `program_id`, `recipient_name`, `mustahik_category`, `bast_ref`, `beneficiary_count`, `amount`, `distribution_date`, `distribution_status`, `documentation_url`, `notes_text`, `validated_by`, `created_by`) VALUES
('SL-009', 'PG-001', '42 keluarga dhuafa — Cibinong', 'Fakir Miskin & Dhuafa', 'BAST/2026/SL-009', 42, 6200000.00, '2026-10-12', 'Tersalurkan', 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85', 'Penyaluran paket beras, minyak goreng, telur, dan lauk siap saji bagi warga lansia dan janda dhuafa di RT 03 Cibinong.', 'Yayasan Pondok Pesantren Motivator Qur''an', 'USR-001'),
('SL-008', 'PG-002', '20 santri binaan — Bogor', 'Santri & Pendidikan', 'BAST/2026/SL-008', 20, 4500000.00, '2026-10-09', 'Tersalurkan', 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=900&q=85', 'Penyerahan beasiswa pendidikan semester ganjil dan bingkisan mushaf Al-Qur’an bagi 20 santri binaan berprestasi.', 'Yayasan Pondok Pesantren Motivator Qur''an', 'USR-001'),
('SL-007', 'PG-003', 'Warga Desa Sukamaju (150 KK)', 'Fasilitas Umum & Sanitasi', 'BAST/2026/SL-007', 150, 12000000.00, '2026-10-03', 'Tersalurkan', 'https://images.unsplash.com/photo-1538300342682-cf57afb97285?auto=format&fit=crop&w=900&q=85', 'Peresmian instalasi sumur bor dan keran umum untuk memfasilitasi kebutuhan air bersih 150 KK di Desa Sukamaju.', 'Yayasan Pondok Pesantren Motivator Qur''an', 'USR-001')
ON DUPLICATE KEY UPDATE `recipient_name` = VALUES(`recipient_name`);

-- 7. SEED ACTIVITIES (GALERI FOTO LAPANGAN)
INSERT INTO `activities` (`id`, `program_id`, `title`, `activity_date`, `location_name`, `image_url`, `description_text`, `activity_status`, `created_by`) VALUES
('ACT-001', 'PG-001', 'Penyaluran Paket Pangan Berkah', '2026-10-12', 'Cibinong, Bogor', 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85', 'Bantuan paket kebutuhan bahan pokok diantar langsung oleh relawan ke rumah-rumah keluarga dhuafa.', 'Aktif', 'USR-002'),
('ACT-002', 'PG-002', 'Dukungan Pendidikan Santri Berprestasi', '2026-10-09', 'Bogor, Jawa Barat', 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=900&q=85', 'Penyaluran beasiswa bulanan dan bantuan perlengkapan belajar bagi santri penghafal Al-Qur’an.', 'Aktif', 'USR-002'),
('ACT-003', 'PG-003', 'Peresmian Sumur Bor Air Bersih', '2026-10-03', 'Desa Sukamaju, Jawa Barat', 'https://images.unsplash.com/photo-1538300342682-cf57afb97285?auto=format&fit=crop&w=900&q=85', 'Uji alir air dan peresmian instalasi pompa listrik ramah lingkungan untuk warga masyarakat desa.', 'Aktif', 'USR-002')
ON DUPLICATE KEY UPDATE `title` = VALUES(`title`);

-- 8. SEED ARTICLES (BERITA & CERITA DAKWAH)
INSERT INTO `articles` (`id`, `title`, `category`, `author_name`, `author_id`, `published_date`, `article_status`, `image_url`, `summary_text`, `content_body`, `view_count`) VALUES
('ART-001', 'Senyum Bahagia 42 Keluarga Dhuafa Penerima Paket Sembako di Cibinong', 'Kabar Penyaluran', 'Budi Santoso', 'USR-002', '2026-10-14', 'Terbit', 'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85', 'Relawan Kitasedekah bergerak menyusuri pemukiman padat untuk mengantarkan paket beras, minyak goreng, dan lauk siap saji.', 'Alhamdulillah, berkat kebaikan para donatur, sebanyak 42 paket sembako lengkap telah berhasil disalurkan langsung ke pintu rumah keluarga lansia dan janda dhuafa di RT 03 Cibinong. Program ini merupakan bagian dari ikhtiar bersama dalam pemenuhan nutrisi pangan bergizi.', 412),
('ART-002', 'Kisah Inspiratif Santri Tahfidz Qur’an Peraih Beasiswa Penuh', 'Inspirasi', 'Budi Santoso', 'USR-002', '2026-10-11', 'Terbit', 'https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=900&q=85', 'Muhammad Rizki, santri yatim yang gigih menghafal Al-Qur’an kini dapat melanjutkan pendidikannya dengan tenang.', 'Dukungan para donatur melalui program Beasiswa Santri Penghafal Qur’an kini berbuah manis. Muhammad Rizki kini telah merampungkan hafalan juz 15 dan bertekad mengabdi menjadi pengajar Al-Qur’an di pelosok desa.', 628),
('ART-003', 'Air Bersih Mengalir: Harapan Baru Warga Desa Sukamaju Setelah Musim Kemarau', 'Kabar Penyaluran', 'Budi Santoso', 'USR-002', '2026-10-05', 'Terbit', 'https://images.unsplash.com/photo-1538300342682-cf57afb97285?auto=format&fit=crop&w=900&q=85', 'Pengeboran sumur sedalam 40 meter tuntas dilaksanakan dan kini siap mengaliri 150 KK warga rawan kekeringan.', 'Keceriaan warga membuncah ketika air bersih pertama kali mengalir deras dari tandon komunal Desa Sukamaju. Sebelumnya warga harus menempuh jarak 3 kilometer untuk mendapatkan air bersih.', 295),
('ART-004', 'Rencana Peluncuran Program Klinik Layanan Medis Keliling Dhuafa 2027', 'Pengumuman', 'Budi Santoso', 'USR-002', '2026-10-16', 'Draft', 'https://images.unsplash.com/photo-1584515979956-d9f6e5d09982?auto=format&fit=crop&w=900&q=85', 'Persiapan armada mobil ambulans dan logistik obat-obatan guna menjangkau pengobatan gratis di desa terisolir.', 'Saat ini tim medis relawan sedang mempersiapkan standard operational procedure dan pengadaan alat kesehatan dasar untuk mobile clinic yayasan.', 0)
ON DUPLICATE KEY UPDATE `title` = VALUES(`title`);

-- 9. SEED FAQS
INSERT INTO `faqs` (`id`, `question_text`, `answer_text`, `sort_order`, `is_active`) VALUES
(1, 'Bagaimana cara berdonasi di Kitasedekah.id?', 'Pilih kampanye sedekah yang ingin Anda bantu di katalog program, klik "Donasi Sekarang", masukkan nominal dan nama, lalu pilih metode pembayaran (QRIS, Virtual Account, atau E-Wallet). Anda akan langsung mendapatkan instruksi pembayaran resmi.', 1, 1),
(2, 'Apakah saya bisa berdonasi secara anonim?', 'Tentu saja. Anda cukup mencentang pilihan "Sembunyikan nama saya (Hamba Allah)" saat mengisi formulir sedekah.', 2, 1),
(3, 'Bagaimana transparansi penyaluran dana donasi?', 'Setiap penyaluran dana di lapangan kami dokumentasikan secara lengkap (foto kegiatan, rincian biaya, dan tanda terima penerima manfaat) dan dipublikasikan di menu Penyaluran & Laporan Keuangan.', 3, 1),
(4, 'Metode pembayaran apa saja yang didukung oleh Payment Gateway?', 'Kami mendukung QRIS Dinamis (GoPay, OVO, ShopeePay, Dana, LinkAja, BCA), serta Virtual Account Bank Mandiri, BCA, BRI, dan BNI melalui Payment Gateway Sandbox.', 4, 1)
ON DUPLICATE KEY UPDATE `question_text` = VALUES(`question_text`);

-- 10. SEED PLATFORM_CONFIGS (Operasional & Legalitas)
INSERT INTO `platform_configs` (`config_key`, `config_value`, `config_group`, `description_text`) VALUES
('org_name', 'Komunitas KitaSedekah.id', 'organization', 'Nama resmi komunitas pengelola platform sedekah'),
('umbrella_foundation', 'Yayasan Pondok Pesantren Motivator Qur''an Islamic Boarding School', 'organization', 'Lembaga / Yayasan pengayom legalitas platform'),
('org_location', 'Ciampea, Kab. Bogor, Jawa Barat', 'organization', 'Lokasi sekretariat operasional'),
('org_phone', '0812-3456-7890', 'organization', 'Nomor kontak resmi yayasan'),
('org_email', 'info@kitasedekah.id', 'organization', 'Email resmi layanan donatur'),
('payment_gateway_provider', 'Midtrans Snap Sandbox', 'payment_gateway', 'Penyedia layanan payment gateway aktif'),
('payment_expiry_minutes', '15', 'payment_gateway', 'Batas waktu kedaluwarsa instruksi pembayaran VA/QRIS (menit)'),
('wa_gateway_provider', 'Fonnte API Sandbox', 'whatsapp', 'Penyedia gateway notifikasi WhatsApp otomatis kepada donatur')
ON DUPLICATE KEY UPDATE `config_value` = VALUES(`config_value`);

-- 11. SEED WEBHOOK LOGS
INSERT INTO `webhook_logs` (`id`, `donation_id`, `event_name`, `gateway_ref`, `payment_method`, `amount`, `http_status_code`, `payload_json`) VALUES
('EVT-9021', 'KS-24080', 'payment.settled', 'PGW-QRS-882319', 'QRIS Dinamis', 500000.00, 200, JSON_OBJECT('order_id', 'KS-24080', 'transaction_status', 'settlement', 'payment_type', 'qris', 'gross_amount', '500000.00'))
ON DUPLICATE KEY UPDATE `event_name` = VALUES(`event_name`);

-- 12. SEED WHATSAPP LOGS
INSERT INTO `whatsapp_logs` (`id`, `donation_id`, `recipient_phone`, `template_type`, `message_body`, `delivery_status`, `gateway_provider`, `response_payload`) VALUES
(1, 'KS-24080', '0813-8822-7711', 'receipt', 'Assalamu''alaikum Warahmatullahi Wabarakatuh, Bpk/Ibu Hamba Allah. Alhamdulillah, dana sedekah Anda sebesar Rp 500.000 untuk program Beasiswa Santri Penghafal Qur''an telah terverifikasi sah.', 'Sent', 'Fonnte API Sandbox', '{"status":true,"detail":"Delivered to sandbox queue"}'),
(2, 'KS-24079', '0857-1920-3344', 'receipt', 'Assalamu''alaikum Warahmatullahi Wabarakatuh, Bpk/Ibu Rizky Maulana. Alhamdulillah, dana sedekah Anda sebesar Rp 100.000 untuk program Paket Pangan untuk Keluarga telah terverifikasi sah.', 'Sent', 'Fonnte API Sandbox', '{"status":true,"detail":"Delivered to sandbox queue"}'),
(3, 'KS-24077', '0812-7788-9900', 'receipt', 'Assalamu''alaikum Warahmatullahi Wabarakatuh, Bpk/Ibu Siti Rahmah. Alhamdulillah, dana sedekah Anda sebesar Rp 1.000.000 untuk program Beasiswa Santri Penghafal Qur''an telah terverifikasi sah.', 'Sent', 'Fonnte API Sandbox', '{"status":true,"detail":"Delivered to sandbox queue"}')
ON DUPLICATE KEY UPDATE `delivery_status` = VALUES(`delivery_status`);

-- 13. SEED ADMIN TASKS (Laporan & Tugas Admin oleh Super Admin)
INSERT INTO `admin_tasks` (`id`, `title`, `description_text`, `assigned_to`, `assigned_role`, `priority`, `task_status`, `due_date`, `report_notes`, `created_by`) VALUES
('TSK-001', 'Audit Verifikasi Transfer Mingguan', 'Cocokkan mutasi rekening masuk dan antrean status Menunggu di modul transaksi.', 'USR-001', 'Admin Sedekah', 'Tinggi', 'Dikerjakan', '2027-01-10', 'Menunggu rekonsiliasi 2 transaksi pending.', 'USR-003'),
('TSK-002', 'Publikasi Dokumentasi Penyaluran Ciampea', 'Unggah foto dokumentasi penyaluran terbaru dan artikel kabar penerima manfaat.', 'USR-002', 'Admin Konten', 'Sedang', 'Baru', '2027-01-12', 'Draft artikel sudah disiapkan.', 'USR-003')
ON DUPLICATE KEY UPDATE `title` = VALUES(`title`);
