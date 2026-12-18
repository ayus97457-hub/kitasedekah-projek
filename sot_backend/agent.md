# `agent.md` — Kontrak Kerja Agen Pengembangan Backend

## 1. Project Identity
- **Nama Sistem:** Sistem Informasi Manajemen Platform Sedekah Berbasis Web dengan Payment Gateway Menggunakan React Vite dan Metode Prototyping pada Komunitas KitaSedekah.id Ciampea Kab. Bogor
- **Entitas / Legalitas Pengayom:** Yayasan Pondok Pesantren Motivator Qur'an Islamic Boarding School (Ciampea, Kab. Bogor)
- **Lingkup Dokumen:** Pembangunan REST API Backend (`/api/v1/*`) menggunakan Node.js, Express.js, dan MySQL (`mysql2/promise`).
- **Lokasi Kode Backend:** `server/` (di dalam root workspace `d:\kitasedekah-platform`).

---

## 2. Urutan Prioritas Source of Truth (SOT)
Jika terjadi pertentangan instruksi, ikuti hierarki berikut secara ketat:
1. Instruksi eksplisit terbaru dari pemilik proyek (User).
2. `sot_backend/database/demoData.sql` (kebenaran mutlak nama tabel, kolom, tipe data, enum, dan relasi foreign key).
3. `sot_backend/docs/API_SPECH.md` (kebenaran mutlak kontrak endpoint, payload request/response, dan HTTP status code).
4. `sot_backend/docs/prd.md` & `sot_backend/docs/implementation_plan.md`.
5. `docs/SOT.md` (SOT frontend yang sudah ada).

---

## 3. Aturan Wajib & Larangan Keras (Hard Rules)

### Larangan Keras (Strictly Forbidden)
1. **DILARANG Menggunakan ORM / Query Builder:** Tidak boleh menginstal atau memakai Prisma, Sequelize, TypeORM, Knex, Mongoose, atau library sejenis. Wajib memakai **`mysql2/promise`** dengan SQL mentah.
2. **DILARANG String Concatenation pada SQL:** Jangan pernah menggabungkan input pengguna ke dalam query SQL menggunakan `+` atau template literal `${variable}`. Seluruh parameter **WAJIB** menggunakan placeholder `?` (`pool.execute(sql, [params])`).
3. **DILARANG Mencampur Layer:** Controller dilarang menulis SQL; Repository dilarang menulis logika bisnis, HTTP status, atau memanggil `res.json()`; Route dilarang memiliki logika proses langsung.
4. **DILARANG Melewati Phase Gate:** Tidak boleh mengerjakan fase berikutnya sebelum seluruh checklist verifikasi fase berjalan terpenuhi dan mendapat persetujuan (*approval*) dari pengguna.
5. **DILARANG Mengirim Password Plaintext atau Bocoran Stack Trace:** Password wajib di-hash dengan `bcryptjs`, dan kolom `password_hash` tidak boleh pernah dikembalikan dalam JSON respons API mana pun.
6. **DILARANG Menggunakan SQL Reserved Keywords sebagai Nama Kolom:** Seluruh query wajib mengikuti nama kolom aman yang terdefinisi pada `sot_backend/database/demoData.sql`.
7. **DILARANG Merusak Frontend Eksisting:** Jangan memodifikasi file frontend `src/` atau `vercel.json` secara sepihak pada fase backend awal tanpa instruksi eksplisit.

### Aturan Wajib (Mandatory Implementation Rules)
1. **Pemisahan Layer Modular (`routes -> controllers -> services -> repositories`):**
   - `routes/`: Hanya mendaftarkan path HTTP, middleware autentikasi/validasi, dan binding ke controller.
   - `controllers/`: Hanya mengekstrak `req.params`, `req.query`, `req.body`, memanggil service, dan mengirim response envelope seragam lewat `responseHelper`.
   - `services/`: Berisi seluruh aturan bisnis, pengecekan hak akses, kalkulasi agregasi/saldo, generasi ID unik, dan pengelolaan **SQL Transaction** (`beginTransaction`, `commit`, `rollback`).
   - `repositories/`: Berisi raw parameterized SQL (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) menggunakan `mysql2/promise`.
2. **Standard Response Envelope:** Setiap respons sukses maupun error wajib mengikuti format `{ success, message, data, meta }`.
3. **Transaksi Atomik untuk Operasi Finansial:** Verifikasi donasi (`Setujui`/`Tolak`), settlement webhook Payment Gateway, dan pencatatan donasi manual terverifikasi wajib atomik agar `donations.donation_status` selalu sinkron dengan `programs.collected_amount` dan `programs.donors_count`.
4. **Enforce RBAC Ketat di Backend:**
   - Endpoint CRUD Program, Artikel, Galeri Foto hanya untuk role `Admin Konten`.
   - Endpoint Verifikasi Pembayaran, Gateway Webhook Log, Kirim WhatsApp, Penyaluran BAST, dan Laporan Keuangan hanya untuk role `Admin Sedekah`.
5. **Bahasa Konten & Error Message:** Gunakan Bahasa Indonesia yang jelas dan sopan untuk pesan kesalahan maupun respons API (`message`).

---

## 4. Protokol Phase Gate (Wajib Dijalankan Setiap Akhir Phase)
Sebelum menyatakan suatu phase selesai:
1. Periksa sintaks seluruh file yang dibuat/diubah.
2. Jalankan server backend dan uji setiap endpoint pada phase tersebut secara langsung (minimal dengan `curl` / `Invoke-RestMethod` / skrip uji) terhadap database MySQL nyata.
3. Pastikan tidak ada error unhandled promise rejection, SQL syntax error, atau bocoran field sensitif.
4. Laporkan secara jujur:
   - Daftar file yang dibuat/diubah.
   - Hasil pengujian endpoint nyata beserta respons aktual.
   - Kekurangan atau prasyarat lingkungan jika ada (mis. MySQL belum aktif).
5. **BERHENTI** dan minta persetujuan pengguna sebelum melanjutkan ke phase berikutnya.
