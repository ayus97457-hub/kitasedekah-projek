# Backend Implementation Plan (Phase-Gated) — Kitasedekah.id

Dokumen ini mengatur tahapan pembangunan backend **Express.js + MySQL (`mysql2/promise`, tanpa ORM)** untuk proyek *Sistem Informasi Manajemen Platform Sedekah Berbasis Web dengan Payment Gateway Menggunakan React Vite dan Metode Prototyping pada Komunitas KitaSedekah.id Ciampea Kab. Bogor*.

Setiap fase bersifat **phase-gated**: agent wajib berhenti setelah verifikasi fase selesai dan menunggu persetujuan pengguna sebelum melangkah ke fase berikutnya.

---

## 1. Struktur Arsitektur Folder Backend (`server/`)

Backend ditempatkan pada direktori `server/` di dalam root workspace (`d:\kitasedekah-platform\server\`) agar terkelola dalam satu repository tanpa mengganggu build frontend Vite (`src/`) maupun hosting Vercel.

```text
kitasedekah-platform/
├── sot_backend/
│   ├── agent.md
│   ├── database/
│   │   └── demoData.sql
│   └── docs/
│       ├── prd.md
│       ├── implementation_plan.md
│       └── API_SPECH.md
├── EXECUTION_PROMPT_BACKEND_PHASE_1.md
├── src/                               # Frontend React + Vite (eksisting)
└── server/                            # Backend Express.js (akan dibangun per phase)
    ├── .env.example
    ├── package.json
    └── src/
        ├── app.js                     # Konfigurasi Express app, CORS, JSON parser, routes, error handler
        ├── server.js                  # Entry point HTTP server & graceful shutdown
        ├── config/
        │   ├── env.js                 # Loader & validasi environment variables
        │   └── db.js                  # Pool koneksi mysql2/promise + helper transaction
        ├── middleware/
        │   ├── authMiddleware.js      # Verifikasi JWT Bearer & pembatasan role (RBAC)
        │   ├── errorMiddleware.js     # 404 Not Found & Global Error Handler
        │   └── validateMiddleware.js  # Validasi input request dasar
        ├── repositories/              # Raw parameterized SQL queries saja (TANPA logic bisnis)
        │   ├── healthRepository.js
        │   ├── userRepository.js
        │   ├── donorRepository.js
        │   ├── programRepository.js
        │   ├── donationRepository.js
        │   ├── distributionRepository.js
        │   ├── contentRepository.js   # articles, activities, faqs, payment_channels, platform_configs
        │   └── logRepository.js       # webhook_logs & whatsapp_logs
        ├── services/                  # Business logic, kalkulasi saldo, SQL transactions
        │   ├── authService.js
        │   ├── userService.js
        │   ├── programService.js
        │   ├── donationService.js
        │   ├── distributionService.js
        │   ├── dashboardService.js
        │   ├── contentService.js
        │   └── whatsappService.js
        ├── controllers/               # Parse req.params/query/body, panggil service, kirim envelope
        │   ├── healthController.js
        │   ├── authController.js
        │   ├── userController.js
        │   ├── programController.js
        │   ├── donationController.js
        │   ├── distributionController.js
        │   ├── dashboardController.js
        │   ├── contentController.js
        │   └── whatsappController.js
        ├── routes/                    # Definisi endpoint /api/v1/* & pemasangan middleware auth
        │   ├── index.js
        │   ├── healthRoutes.js
        │   ├── authRoutes.js
        │   ├── userRoutes.js
        │   ├── programRoutes.js
        │   ├── donationRoutes.js
        │   ├── distributionRoutes.js
        │   ├── dashboardRoutes.js
        │   ├── contentRoutes.js
        │   └── whatsappRoutes.js
        └── utils/
            ├── responseHelper.js      # Format envelope seragam { success, message, data, meta }
            ├── appError.js            # Custom Error class dengan HTTP status code
            └── idGenerator.js         # Generator ID domain (PG-xxx, KS-xxxxx, SL-xxx, BAST/YYYY/SL-xxx)
```

---

## 2. Tahapan Implementasi (Phase-Gated Roadmap)

### Phase 0 — Source of Truth (SOT) & Schema Approval *(Status: Saat Ini)*
- **Tujuan:** Menetapkan seluruh spesifikasi basis data, kebutuhan produk, kontrak API, dan aturan pengerjaan backend sebelum satu baris kode backend ditulis.
- **Deliverables:**
  - `sot_backend/database/demoData.sql`
  - `sot_backend/docs/prd.md`
  - `sot_backend/docs/implementation_plan.md`
  - `sot_backend/docs/API_SPECH.md`
  - `sot_backend/agent.md`
  - `EXECUTION_PROMPT_BACKEND_PHASE_1.md`
- **Gate Criteria:** Seluruh dokumen disetujui oleh pemilik proyek.

---

### Phase 1 — Project Foundation & Database Setup
- **Tujuan:** Membangun kerangka server Express.js yang bersih, mengimpor/memverifikasi skema `sot_backend/database/demoData.sql` pada MySQL 8+, dan menyediakan endpoint health check.
- **Ruang Lingkup:**
  - Inisialisasi `server/package.json` (`express`, `mysql2`, `dotenv`, `cors`, `helmet`, `bcryptjs`, `jsonwebtoken`).
  - Setup `server/.env.example` dan `server/src/config/env.js`.
  - Setup connection pool `mysql2/promise` + transaction helper pada `server/src/config/db.js`.
  - Setup `responseHelper.js`, `appError.js`, `errorMiddleware.js`, `app.js`, dan `server.js`.
  - Implementasi `GET /api/v1/health` (cek konektivitas MySQL `SELECT 1` + uptime).
- **Verifikasi:** Server menyala pada port `5000`, `GET /api/v1/health` mengembalikan HTTP `200 OK` dengan status database `connected`.
- **Stop Condition:** Berhenti dan laporkan hasil verifikasi Phase 1 untuk persetujuan sebelum masuk Phase 2.

---

### Phase 2 — Authentication (RBAC), Profile & Role Dashboards
- **Tujuan:** Mengaktifkan sistem login pengurus resmi (`Admin Sedekah` & `Admin Konten`), proteksi JWT, dan endpoint agregasi KPI dashboard serta metadata awal platform.
- **Ruang Lingkup:**
  - `authRepository`, `authService`, `authController`, `authRoutes`:
    - `POST /api/v1/auth/login` (verifikasi `bcryptjs`, generate JWT berisi `id`, `email`, `user_role`).
    - `GET /api/v1/auth/me` & `PATCH /api/v1/auth/password`.
  - `authMiddleware.js`: `verifyToken` & `requireRole(...allowedRoles)`.
  - `userRepository`, `userService`, `userController`, `userRoutes`:
    - `GET /api/v1/users`, `POST /api/v1/users`, `PATCH /api/v1/users/:id`, `PATCH /api/v1/users/:id/status`, `DELETE /api/v1/users/:id`.
    - `GET /api/v1/donors` & `GET /api/v1/donors/:id` (CRM donatur tamu).
  - `dashboardRepository`, `dashboardService`, `dashboardController`, `dashboardRoutes`:
    - `GET /api/v1/dashboard/finance` (khusus `Admin Sedekah`).
    - `GET /api/v1/dashboard/content` (khusus `Admin Konten`).
    - `GET /api/v1/dashboard/analytics` (gabungan KPI & grafik tren).
    - `GET /api/v1/public/overview` (ringkasan statistik publik, FAQ, channel pembayaran, konfigurasi lembaga).
- **Verifikasi:** Uji login kedua role, uji akses ditolak (`403`) saat `Admin Konten` mengakses endpoint keuangan dan sebaliknya, serta cek output dashboard sesuai data `demoData.sql`.
- **Stop Condition:** Berhenti dan minta persetujuan sebelum masuk Phase 3.

---

### Phase 3 — Master Data: Program Donasi & Konten Publikasi
- **Tujuan:** Mengimplementasikan manajemen penuh Program Donasi (Modul 2) serta Publikasi Kabar & Galeri Dokumentasi (Modul 7).
- **Ruang Lingkup:**
  - `programRepository`, `programService`, `programController`, `programRoutes`:
    - Publik: `GET /api/v1/programs`, `GET /api/v1/programs/:id` (include kabar penyaluran & donatur terverifikasi + doa).
    - Admin Konten: `POST /api/v1/programs`, `PUT /api/v1/programs/:id`, `DELETE /api/v1/programs/:id`.
  - `contentRepository`, `contentService`, `contentController`, `contentRoutes`:
    - Artikel Berita/Cerita: `GET /api/v1/articles`, `GET /api/v1/articles/:id` (auto-increment `view_count`), `POST /api/v1/articles`, `PUT /api/v1/articles/:id`, `DELETE /api/v1/articles/:id`.
    - Galeri Foto Lapangan: `GET /api/v1/activities`, `POST /api/v1/activities`, `PUT /api/v1/activities/:id`, `DELETE /api/v1/activities/:id`.
    - Konfigurasi & FAQ: `GET /api/v1/configs`, `PUT /api/v1/configs/:key`, `GET /api/v1/faqs`.
- **Verifikasi:** CRUD program, berita, dan galeri bekerja persisten ke MySQL; role guard `Admin Konten` aktif; validasi penghapusan program yang memiliki relasi berjalan baik.
- **Stop Condition:** Berhenti dan minta persetujuan sebelum masuk Phase 4.

---

### Phase 4 — Core Business Logic: Transaksi Donasi, Payment Gateway Webhook & Notifikasi WhatsApp
- **Tujuan:** Mengimplementasikan alur transaksi donatur publik, verifikasi manual admin, simulator/webhook Payment Gateway (Midtrans Sandbox), serta layanan & logging notifikasi WhatsApp (Modul 3 & 6).
- **Ruang Lingkup:**
  - `donationRepository`, `donationService`, `donationController`, `donationRoutes`, `logRepository`:
    - Publik: `POST /api/v1/donations` (buat donasi baru, validasi minimal Rp 10.000, sinkronisasi CRM `donors`), `GET /api/v1/donations/track?q=...`, `GET /api/v1/donations/:id/invoice`.
    - Sandbox / Webhook Gateway: `POST /api/v1/donations/:id/simulate-payment`, `POST /api/v1/donations/webhook` (atomik SQL Transaction + idempoten + insert `webhook_logs`).
    - Admin Sedekah: `GET /api/v1/donations` (filter status, channel, search), `POST /api/v1/donations/manual`, `GET /api/v1/donations/:id`, `PUT /api/v1/donations/:id`, `DELETE /api/v1/donations/:id`, `PATCH /api/v1/donations/:id/verify` (Setujui/Tolak atomik + update `programs.collected_amount` & `donors_count`), `GET /api/v1/webhooks/logs`.
  - `whatsappService`, `whatsappController`, `whatsappRoutes`:
    - `POST /api/v1/whatsapp/send` (kirim/simulasi pesan `receipt`/`reminder`/`distribution`, catat `whatsapp_logs`, update `donations.wa_notified = 1`).
    - `GET /api/v1/whatsapp/logs`.
- **Verifikasi:** Uji alur lengkap: buat donasi -> status `Menunggu` -> simulasi/verify `Terverifikasi` -> saldo `programs.collected_amount` dan `donors_count` bertambah tepat 1 kali -> cek idempotensi -> kirim notifikasi WA tercatat di `whatsapp_logs`.
- **Stop Condition:** Berhenti dan minta persetujuan sebelum masuk Phase 5.

---

### Phase 5 — Penyaluran Dana (BAST), Laporan Akuntabilitas & Integrasi Frontend
- **Tujuan:** Menyelesaikan Modul 4 (Penyaluran Dana Mustahik, BAST, dan Laporan Keuangan) serta menghubungkan aplikasi React Vite (`src/`) ke REST API backend dan verifikasi menyeluruh.
- **Ruang Lingkup:**
  - `distributionRepository`, `distributionService`, `distributionController`, `distributionRoutes`:
    - `GET /api/v1/distributions` (filter program, kategori asnaf, search).
    - `GET /api/v1/distributions/:id` (detail BAST resmi).
    - `POST /api/v1/distributions` (auto-generate `SL-xxx` & `BAST/YYYY/SL-xxx`, validasi saldo kas bersih).
    - `PUT /api/v1/distributions/:id`, `DELETE /api/v1/distributions/:id`.
    - `GET /api/v1/reports/financials` (rekap total masuk terverifikasi, total tersalurkan, saldo kas bersih, rasio penyerapan, dan neraca per program).
  - Finalisasi dokumentasi koneksi API pada frontend (konfigurasi `VITE_API_BASE_URL`, penghapusan tombol *Role Switcher* demo setelah autentikasi JWT aktif).
- **Verifikasi:** Uji seluruh alur End-to-End (E2E), cek akurasi kalkulasi saldo laporan (`SUM Terverifikasi - SUM Tersalurkan`), dan pastikan `npm run build` frontend tetap lulus 0 error.
- **Stop Condition:** Final sign-off oleh pengguna.
