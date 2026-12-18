# EXECUTION PROMPT — BACKEND PHASE 1: Project Foundation & Database Setup

Bertindaklah sebagai Senior Node.js Backend Engineer yang disiplin mengikuti kontrak SOT dan arsitektur modular tanpa ORM.

## 1. Sumber Kebenaran Wajib (Baca Sebelum Menulis Kode)
Baca seluruh file berikut secara berurutan sebelum melakukan perubahan apa pun:
1. `sot_backend/agent.md`
2. `sot_backend/docs/prd.md`
3. `sot_backend/docs/implementation_plan.md`
4. `sot_backend/docs/API_SPECH.md`
5. `sot_backend/database/demoData.sql`

---

## 2. Tujuan Phase 1
Membangun fondasi proyek backend **Express.js + MySQL (`mysql2/promise`, tanpa ORM)** di dalam direktori `server/` yang terhubung ke basis data `kitasedekah_db`, dilengkapi struktur layer modular, helper respons seragam, penanganan error terpusat, dan endpoint `GET /api/v1/health`.

> ⚠️ **Batas Ruang Lingkup Phase 1:** Pada fase ini **JANGAN** dulu mengimplementasikan modul Auth, CRUD Program, Donasi, Penyaluran, atau Konten (itu bagian Phase 2–5). Fokus 100% hanya pada fondasi server, pool database, middleware inti, dan health check!

---

## 3. Langkah Eksekusi Terurut

### Langkah 1: Inspect Workspace & Prasyarat MySQL
- Periksa struktur direktori root `d:\kitasedekah-platform` untuk memastikan folder `server/` belum bentrok dan frontend `src/` tidak tersentuh.
- Periksa ketersediaan Node.js (`node -v`, `npm -v`) dan status layanan MySQL lokal (jika berjalan di port 3306).

### Langkah 2: Setup `server/package.json` & Environment Template
Buat direktori `server/` beserta `server/package.json` dengan:
- `"name": "kitasedekah-backend"`
- `"type": "module"` (atau CommonJS konsisten, disarankan ESM `"type": "module"` sesuai `"type": "module"` di frontend).
- Dependencies wajib: `express`, `mysql2`, `dotenv`, `cors`, `helmet`, `bcryptjs`, `jsonwebtoken`.
- DevDependencies: `nodemon` (opsional) atau script `"start": "node src/server.js"`, `"dev": "node --watch src/server.js"`.
- Buat `server/.env.example` berisi:
  - `PORT=5000`
  - `NODE_ENV=development`
  - `CORS_ORIGIN=http://localhost:5173`
  - `DB_HOST=127.0.0.1`
  - `DB_PORT=3306`
  - `DB_USER=root`
  - `DB_PASSWORD=`
  - `DB_NAME=kitasedekah_db`
  - `JWT_SECRET=ganti_dengan_secret_panjang_minimal_32_karakter`
  - `JWT_EXPIRES_IN=1d`
- Jalankan `npm install` di dalam folder `server/`.

### Langkah 3: Setup Konfigurasi & `mysql2/promise` Pool (`server/src/config/`)
- **`server/src/config/env.js`:** Muat `dotenv` dan ekspor objek konfigurasi terstruktur beserta validasi variabel kritis.
- **`server/src/config/db.js`:**
  - Buat pool koneksi menggunakan `mysql2.createPool(...)` (`waitForConnections: true`, `connectionLimit: 10`, `queueLimit: 0`, `decimalNumbers: true`).
  - Sediakan helper `testDatabaseConnection()` untuk menjalankan `SELECT 1`.
  - Sediakan helper `withTransaction(callback)` yang mengambil connection dari pool, menjalankan `beginTransaction()`, meneruskan `conn` ke callback, lalu `commit()` jika sukses atau `rollback()` jika error, dan selalu memanggil `conn.release()` di blok `finally`.

### Langkah 4: Setup Utilities & Middleware Inti
- **`server/src/utils/appError.js`:** Custom class `AppError extends Error` dengan `statusCode`, `code`, dan `details`.
- **`server/src/utils/responseHelper.js`:** Fungsi `sendSuccess(res, { statusCode = 200, message, data = null, meta = null })` dan `sendError(...)` yang memproduksi format envelope:
  ```json
  { "success": true, "message": "...", "data": ..., "meta": ... }
  ```
- **`server/src/middleware/errorMiddleware.js`:**
  - `notFoundHandler(req, res, next)` untuk rute tak dikenal (`404`).
  - `globalErrorHandler(err, req, res, next)` untuk menangani `AppError`, error syntax JSON, maupun error MySQL (`ER_DUP_ENTRY` -> `409`, `ER_NO_REFERENCED_ROW_2` -> `422`), tanpa membocorkan stack trace di produksi.

### Langkah 5: Setup Health Check Modular (`routes -> controllers -> services -> repositories`)
- **`server/src/repositories/healthRepository.js`:** Menjalankan raw query parameterized/statis `SELECT 1 AS db_ok, VERSION() AS mysql_version`.
- **`server/src/services/healthService.js`:** Memanggil `healthRepository`, mengecek apakah tabel inti dari `demoData.sql` sudah tersedia (`SHOW TABLES`), dan merakit payload status kesehatan server.
- **`server/src/controllers/healthController.js`:** Memanggil `healthService` dan mengembalikan response envelope via `responseHelper`.
- **`server/src/routes/healthRoutes.js` & `server/src/routes/index.js`:** Mendaftarkan rute `GET /api/v1/health`.

### Langkah 6: Bootstrap Express App (`server/src/app.js` & `server/src/server.js`)
- Pasang `helmet()`, `cors({ origin: ... })`, `express.json({ limit: '5mb' })`, router `/api/v1`, `notFoundHandler`, dan `globalErrorHandler`.
- Pada `server.js`, lakukan `app.listen(env.port)` serta tangani `SIGINT` / `SIGTERM` untuk menutup pool database dengan rapi (`pool.end()`).

### Langkah 7: Eksekusi Import Database & Pengujian Nyata
- Pastikan database `kitasedekah_db` dibuat & di-seed dari `sot_backend/database/demoData.sql`.
- Jalankan server backend dan uji `GET http://localhost:5000/api/v1/health`.
- Verifikasi respons JSON sesuai `sot_backend/docs/API_SPECH.md` (`success: true`, `database: "connected"`).
- Verifikasi juga rute tidak ada (`GET http://localhost:5000/api/v1/tidak-ada`) mengembalikan HTTP `404` dengan response envelope `{ success: false, ... }`.
- Pastikan build frontend (`npm run build` di root) tetap berjalan tanpa terpengaruh.

---

## 4. Checklist Verifikasi Phase 1
- [ ] Folder `server/` terbuat dengan struktur `config/`, `middleware/`, `repositories/`, `services/`, `controllers/`, `routes/`, `utils/`.
- [ ] Tidak ada library ORM di `server/package.json` (hanya `mysql2`).
- [ ] File `sot_backend/database/demoData.sql` berhasil diimpor ke MySQL 8+ tanpa error reserved keyword maupun foreign key.
- [ ] Pool `mysql2/promise` + helper `withTransaction` siap dipakai untuk fase selanjutnya.
- [ ] `GET /api/v1/health` mengembalikan HTTP `200 OK` dengan envelope standar dan `database: "connected"`.
- [ ] Rute invalid mengembalikan HTTP `404` dengan envelope error standar.
- [ ] Kode frontend eksisting (`src/`, `package.json` root, `vercel.json`) tidak rusak.

---

## 5. Stop Condition (Phase Gate Wajib)
Setelah semua checklist di atas terverifikasi dan diuji:
1. Sajikan laporan ringkas berisi: file yang dibuat, hasil uji `GET /api/v1/health` dan `404`, serta jumlah tabel terdeteksi pada `kitasedekah_db`.
2. **BERHENTI TOTAL.** Jangan membuat endpoint Auth/Dashboard (Phase 2) sebelum user memberikan persetujuan eksplisit untuk melanjutkan ke **Phase 2**.
