# Product Requirements Document (PRD) — Backend REST API Kitasedekah.id

**Nama Proyek:** Sistem Informasi Manajemen Platform Sedekah Berbasis Web dengan Payment Gateway Menggunakan React Vite dan Metode Prototyping pada Komunitas KitaSedekah.id Ciampea Kab. Bogor  
**Entitas Legalitas / Pengayom:** Yayasan Pondok Pesantren Motivator Qur'an Islamic Boarding School (Ciampea, Kab. Bogor)  
**Versi Dokumen:** 1.0 (Backend Phase Baseline)  
**Tech Stack:** Node.js + Express.js + MySQL (`mysql2/promise`, tanpa ORM) + JWT + `bcryptjs` + Midtrans Snap API (Sandbox) + WhatsApp Gateway (Fonnte API Sandbox)

---

## 1. Product Vision
Menyediakan layanan REST API yang andal, aman, dan transaksional untuk mendukung platform filantropi digital **KitaSedekah.id** di bawah naungan Yayasan Pondok Pesantren Motivator Qur'an Ciampea. Backend menggantikan data dummy statis (`src/data.js`) menjadi basis data persisten MySQL dengan otorisasi RBAC ketat, verifikasi pembayaran terintegrasi payment gateway, akuntabilitas penyaluran mustahik (BAST), dan otomasi notifikasi WhatsApp kepada donatur.

---

## 2. Problem Statement
1. **Ketergantungan State Lokal:** Prototipe frontend saat ini menyimpan program, transaksi donasi, penyaluran dana, dan konten di memori browser sehingga data hilang saat refresh.
2. **Keamanan & Pemisahan Peran (RBAC):** Fitur *Role Switcher* demo pada frontend tidak aman untuk lingkungan produksi; sistem membutuhkan autentikasi berbasis email + password terenkripsi (`bcrypt`) dan token JWT dengan validasi peran per endpoint.
3. **Konsistensi Finansial Atomik:** Persetujuan transaksi donasi (baik manual maupun webhook Payment Gateway) harus memperbarui status donasi, saldo terkumpul program, jumlah donatur, dan profil CRM donatur secara atomik agar laporan keuangan bebas selisih.
4. **Otomasi Komunikasi Donatur:** Diperlukan pencatatan log dan layanan pengiriman notifikasi WhatsApp resmi (tanda terima + doa, pengingat pembayaran, dan kabar penyaluran BAST).

---

## 3. Goals & Non-Goals

### Goals
- Menyediakan REST API berstandar `/api/v1/*` dengan response envelope seragam `{ success, message, data, meta }`.
- Mengimplementasikan autentikasi pengurus (`Admin Sedekah` & `Admin Konten`) menggunakan JWT dan password hash `bcryptjs`.
- Mengelola transaksi donasi publik (*frictionless* tanpa wajib login) serta integrasi simulator/webhook Payment Gateway Midtrans.
- Menjaga integritas saldo finansial (`Donasi Terverifikasi - Penyaluran = Saldo Kas Bersih`) menggunakan SQL Transaction (`BEGIN / COMMIT / ROLLBACK`).
- Mendukung manajemen penuh konten publik (Program Donasi, Artikel Berita/Cerita, Galeri Foto Kegiatan, FAQ) oleh `Admin Konten`.
- Menyediakan endpoint pencatatan dan riwayat notifikasi WhatsApp resmi kepada donatur.

### Non-Goals (Di Luar Lingkup Tahap Ini)
- Pembayaran produksi uang riil (*real-money live merchant settlement*) — tetap menggunakan lingkungan Sandbox.
- Sistem login/registrasi wajib untuk donatur publik (*donatur tetap guest/frictionless*).
- Integrasi sistem akuntansi perpajakan, mutasi iBanking otomatis (*scraping*), atau aplikasi mobile native.
- Penggunaan ORM (*Sequelize*, *Prisma*, *TypeORM*) — seluruh akses data wajib menggunakan **raw parameterized SQL queries** via `mysql2/promise`.

---

## 4. Target Consumer / Actor & Matriks Hak Akses (RBAC)

| Aktor | Autentikasi | Ruang Lingkup Akses Backend |
| :--- | :---: | :--- |
| **Publik / Donatur (Tamu)** | Tanpa Login | Melihat beranda/statistik publik, daftar & detail program, daftar penyaluran & galeri, FAQ, membuat transaksi donasi baru (`/donasi`), cek status donasi mandiri, melihat nota digital (`/nota/:id`), dan memicu simulasi bayar Sandbox. |
| **Admin Sedekah** | JWT (`Admin Sedekah`) | Akses Dashboard Keuangan, CRUD Donasi Manual, Antrean Verifikasi Transfer (Setujui/Tolak), Simulator Webhook Payment Gateway, Kirim & Log Notifikasi WhatsApp, CRUD Penyaluran Dana & Cetak Data BAST, Laporan Keuangan & Ekspor Data, Manajemen Pengurus (Pengguna & CRM Donatur). **Dilarang** mengakses modul CRUD Program, Berita, atau Galeri. |
| **Admin Konten** | JWT (`Admin Konten`) | Akses Dashboard Konten, CRUD Program Donasi (termasuk status & banner), CRUD Artikel Berita & Cerita (`Terbit`/`Draft`), CRUD Galeri Foto Kegiatan Lapangan, Manajemen Pengurus. **Dilarang** mengakses modul Verifikasi Pembayaran, Gateway, atau Penyaluran Kas. |
| **Payment Gateway Webhook** | Signature / Secret Key | Endpoint callback server-to-server (`POST /api/v1/donations/webhook`) untuk memperbarui status pembayaran otomatis. |

---

## 5. Database Schema Overview
Skema lengkap didefinisikan pada `sot_backend/database/demoData.sql` untuk MySQL 8.0+ (Engine InnoDB, `utf8mb4_unicode_ci`), terdiri dari **12 tabel**:

1. **`users`**: Akun pengurus internal (`USR-001`, `USR-002`) dengan `password_hash`, `user_role`, `account_status`, dan data profil.
2. **`donors`**: Direktori CRM donatur tamu (`DON-001`, `DON-002`) untuk rekap riwayat dan loyalitas donasi tanpa akun login.
3. **`payment_channels`**: Master saluran pembayaran (`qris`, `bca_va`, `mandiri_va`, `bri_va`, `gopay`).
4. **`programs`**: Kampanye sedekah (`PG-001`..`PG-004`) lengkap dengan target, dana terkumpul, jumlah donatur, kategori, dan status.
5. **`donations`**: Catatan transaksi sedekah (`KS-24081`..`KS-24076`), referensi gateway, status pembayaran (`Menunggu`/`Terverifikasi`/`Ditolak`), doa donatur, dan flag `wa_notified`.
6. **`distributions`**: Catatan realisasi penyaluran mustahik (`SL-009`..`SL-007`), nomor referensi `bast_ref` (`BAST/2026/SL-xxx`), kategori asnaf, jumlah penerima manfaat, dan bukti foto.
7. **`activities`**: Galeri dokumentasi kegiatan lapangan (`ACT-001`..`ACT-003`) yang terhubung ke program terkait.
8. **`articles`**: Berita & cerita dakwah (`ART-001`..`ART-004`) dengan status `Terbit` / `Draft` dan penghitung pembaca (`view_count`).
9. **`faqs`**: Daftar pertanyaan umum publik pada Landing Page.
10. **`platform_configs`**: Tabel operasional konfigurasi identitas organisasi, naungan Yayasan Ponpes Motivator Qur'an Ciampea, batas waktu bayar, dan pengaturan sandbox gateway.
11. **`webhook_logs`**: Audit histori callback Payment Gateway (`EVT-9021`, dsb.).
12. **`whatsapp_logs`**: Audit histori pengiriman pesan WhatsApp (`receipt`, `reminder`, `distribution`).

---

## 6. Functional Requirements (FR)

- **FR-01 — Health Check & Konfigurasi Platform:** Server menyediakan `GET /api/v1/health` untuk memverifikasi status proses Express dan konektivitas pool MySQL, serta endpoint baca/ubah konfigurasi platform dasar.
- **FR-02 — Autentikasi & Otorisasi Pengurus (Modul 1):** Login pengurus dengan validasi `email` & `password_hash` (`bcryptjs`), penerbitan JWT (`expiresIn`), pengambilan profil `/auth/me`, ubah kata sandi, dan middleware proteksi role (`requireRole('Admin Sedekah')` / `requireRole('Admin Konten')`).
- **FR-03 — Manajemen Pengguna & Direktori Donatur CRM (Modul 1):** CRUD data pengurus internal (`users`), toggle status `Aktif`/`Nonaktif`, serta pembacaan direktori donatur tamu (`donors`) beserta riwayat donasinya.
- **FR-04 — Manajemen Program Donasi & Katalog Publik (Modul 2):** Daftar publik & admin (dengan filter kategori, status, dan pencarian), detail program beserta kabar penyaluran dan daftar donatur terverifikasi + doa, tambah/ubah/hapus program oleh `Admin Konten` (validasi tidak dapat menghapus program yang sudah memiliki transaksi terverifikasi atau penyaluran).
- **FR-05 — Alur Donasi Publik, Pembayaran & Nota Digital (Modul 3 & 6):** Membuat transaksi donasi baru dari formulir `/donasi` (otomatis menghasilkan ID `KS-xxxxx`, `gateway_ref`, nomor instruksi VA/QRIS), melacak status donasi mandiri tanpa login berdasarkan ID/nama/kontak, mengambil data Nota Digital Resmi, serta mendukung pencatatan donasi manual/offline oleh `Admin Sedekah`.
- **FR-06 — Verifikasi Pembayaran & Webhook Payment Gateway (Modul 3):** Antrean transaksi `Menunggu`, aksi `Setujui` / `Tolak` (dengan alasan penolakan), serta simulasi & handler Webhook Payment Gateway (`Settlement`/`Expired`) yang dijalankan dalam **SQL Transaction** untuk meng-update status `donations`, menambah `collected_amount` + `donors_count` di `programs`, dan mencatat `webhook_logs` secara atomik (idempoten agar transaksi terverifikasi tidak terhitung ganda).
- **FR-07 — Penyaluran Dana Mustahik, BAST & Laporan Keuangan (Modul 4):** CRUD pencatatan penyaluran dana asnaf dengan generasi otomatis nomor `BAST/YYYY/SL-xxx`, validasi agar penyaluran baru tidak melebihi saldo kas tersedia (atau memberi peringatan terkendali), rekap neraca per program, dan ringkasan metrik akuntabilitas (*Total Donasi Masuk Terverifikasi*, *Total Tersalurkan*, *Saldo Kas Bersih*, *Rasio Penyerapan*).
- **FR-08 — Dashboard Analitik Pengurus (Modul 5):** Endpoint agregasi terpisah sesuai peran:
  - Dashboard Keuangan (`Admin Sedekah`): KPI kas masuk/keluar, jumlah pending, tren bulanan/mingguan, distribusi saluran bayar.
  - Dashboard Konten (`Admin Konten`): jumlah program aktif, artikel terbit/draft, galeri foto, total tayangan artikel, dan progres target kampanye.
- **FR-09 — Publikasi Berita/Cerita & Galeri Dokumentasi (Modul 7):** CRUD artikel berita (`Terbit`/`Draft`, increment `view_count` saat dibaca publik) dan CRUD galeri foto kegiatan lapangan (`activities`) dengan relasi opsional ke `programs`.
- **FR-10 — Notifikasi WhatsApp Resmi Donatur:** Endpoint pengiriman/simulasi pesan WhatsApp (`receipt`, `reminder`, `distribution`) via Fonnte Sandbox, menyimpan histori di `whatsapp_logs`, serta mengubah status `wa_notified = 1` pada `donations`.

---

## 7. Non-Functional Requirements (NFR)

- **NFR-01 — Keamanan Query SQL (Anti SQL Injection):** Seluruh query database **wajib** menggunakan parameterized placeholders (`?`) dari `mysql2/promise`. Dilarang keras melakukan string concatenation atau template literal variabel user ke dalam query SQL.
- **NFR-02 — Atomisitas Transaksi Finansial:** Operasi yang memodifikasi lebih dari satu tabel keuangan (verifikasi pembayaran, settlement webhook, pencatatan donasi terverifikasi, dan pembatalan) wajib dibungkus dalam `connection.beginTransaction()`, `commit()`, dan `rollback()`.
- **NFR-03 — Integritas Data & Validasi Input:** Setiap request body dan parameter divalidasi di controller/validator sebelum masuk ke service (nominal sedekah publik minimal Rp 10.000, status mengikuti ENUM resmi SOT).
- **NFR-04 — Standard Response Envelope:** Seluruh endpoint API wajib mengembalikan JSON konsisten:
  ```json
  {
    "success": true,
    "message": "Deskripsi singkat hasil operasi",
    "data": {},
    "meta": null
  }
  ```
- **NFR-05 — Penanganan Error Terpusat:** Seluruh exception async diteruskan ke global error handler middleware dengan kode status HTTP semantik (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `422`, `500`) tanpa membocorkan stack trace sensitif di mode produksi.
- **NFR-06 — Perlindungan Kredensial & CORS:** Konfigurasi sensitif (`DB_PASSWORD`, `JWT_SECRET`, `MIDTRANS_SERVER_KEY`, `FONNTE_TOKEN`) disimpan di `.env` (tidak di-commit), dan CORS dikonfigurasi hanya mengizinkan origin frontend resmi (localhost Vite & domain Vercel produksi).
- **NFR-07 — Pemisahan Layer Arsitektur:** Kode dipisahkan tegas menjadi `routes -> controllers -> services -> repositories -> mysql2 pool`.
