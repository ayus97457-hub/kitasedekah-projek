# Panduan Hosting Backend KitaSedekah.id di Railway

Dokumen ini menjelaskan langkah deploy backend (`sot_backend/server`) dan database MySQL (`sot_backend/database/demoData.sql`) ke **Railway**, lalu menghubungkannya ke frontend **Vercel**.

---

## 1. Buat Project & Database MySQL di Railway
1. Login ke [Railway](https://railway.app) menggunakan akun GitHub Anda.
2. Klik **New Project** -> **Deploy from GitHub repo** -> pilih **`ayus97457-hub/kitasedekah-projek`**.
3. Klik kanan pada canvas project (atau klik **+ Create**) -> pilih **Database** -> **Add MySQL**.
4. Tunggu hingga service **MySQL** berstatus **Online**.

---

## 2. Import Skema & Data Awal (`demoData.sql`) ke MySQL Railway
1. Buka service **MySQL** di Railway -> tab **Variables** / **Connect** -> salin connection string atau host/port/user/password/database (`MYSQLHOST`, `MYSQLPORT`, `MYSQLUSER`, `MYSQLPASSWORD`, `MYSQLDATABASE`, biasanya database default Railway bernama `railway`).
2. Import file [demoData.sql](../database/demoData.sql) menggunakan MySQL client (MySQL Workbench / DBeaver / CLI):
   - Jika memakai database default `railway` (bukan `kitasedekah_db`), jalankan isi `CREATE TABLE` dan `INSERT` di dalam database tersebut, atau gunakan user root Railway bila diizinkan membuat `kitasedekah_db`.
   - Verifikasi terdapat **12 tabel**: `users`, `donors`, `payment_channels`, `programs`, `donations`, `distributions`, `activities`, `articles`, `faqs`, `platform_configs`, `webhook_logs`, `whatsapp_logs`.

---

## 3. Konfigurasi Service Backend (`sot_backend/server`)
1. Klik service GitHub repo Anda di Railway -> masuk ke tab **Settings**:
   - **Root Directory:** isi **`sot_backend/server`**
   - File [railway.json](../server/railway.json) akan otomatis mengatur `startCommand: "npm start"` dan `healthcheckPath: "/api/v1/health"`.
2. Masuk ke tab **Variables** pada service backend dan tambahkan variabel berikut:

```env
NODE_ENV=production
CORS_ORIGIN=https://<domain-vercel-anda>.vercel.app,http://localhost:5173

# Hubungkan langsung ke service MySQL Railway menggunakan Variable Reference:
DB_HOST=${{MySQL.MYSQLHOST}}
DB_PORT=${{MySQL.MYSQLPORT}}
DB_USER=${{MySQL.MYSQLUSER}}
DB_PASSWORD=${{MySQL.MYSQLPASSWORD}}
DB_NAME=${{MySQL.MYSQLDATABASE}}

# Security JWT (ganti dengan string acak panjang minimal 32 karakter)
JWT_SECRET=ganti_dengan_secret_acak_baru_minimal_32_karakter
JWT_EXPIRES_IN=1d

# Fonnte WhatsApp Gateway
FONNTE_TOKEN=<isi_token_fonnte_anda>
FONNTE_API_URL=https://api.fonnte.com/send
FONNTE_DEVICE_URL=https://api.fonnte.com/device
FONNTE_COUNTRY_CODE=62

# Midtrans Sandbox Payment Gateway
MIDTRANS_IS_PRODUCTION=false
MIDTRANS_SERVER_KEY=SB-Mid-server-...
MIDTRANS_CLIENT_KEY=SB-Mid-client-...
MIDTRANS_SECRET_KEY=
MIDTRANS_SNAP_URL=https://app.sandbox.midtrans.com/snap/v1/transactions
MIDTRANS_API_URL=https://api.sandbox.midtrans.com/v2
```

> **Catatan:** Backend juga sudah otomatis membaca `MYSQLHOST`, `MYSQLPORT`, `MYSQLUSER`, `MYSQLPASSWORD`, `MYSQLDATABASE`, dan `MYSQL_URL` jika Anda tidak mengisi variabel `DB_*`. `PORT` disuntikkan otomatis oleh Railway dan server sudah bind ke `0.0.0.0`.

3. Masuk ke tab **Settings** -> **Networking** -> klik **Generate Domain** untuk mendapatkan URL publik backend (misalnya `https://kitasedekah-backend-production.up.railway.app`).

---

## 4. Verifikasi Backend & Sambungkan ke Vercel + Midtrans Webhook
1. Buka `https://<domain-railway-anda>.up.railway.app/api/v1/health` -> pastikan merespons `HTTP 200 OK` dengan `"database": "connected"` dan `"schemaReady": true`.
2. Di **Dashboard Vercel** (proyek frontend):
   - Buka **Settings > Environment Variables**.
   - Tambahkan/ubah:
     `VITE_API_BASE_URL=https://<domain-railway-anda>.up.railway.app/api/v1`
   - Lakukan **Redeploy** frontend di Vercel.
3. Di **Dashboard Midtrans Sandbox**:
   - Buka **Settings > Configuration > Payment Notification URL**.
   - Isi dengan: `https://<domain-railway-anda>.up.railway.app/api/v1/donations/webhook`.
