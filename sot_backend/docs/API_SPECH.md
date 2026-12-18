# REST API Specification (`API_SPECH.md`) — Kitasedekah.id Backend v1

**Base URL Lokal:** `http://localhost:5000/api/v1`  
**Content-Type:** `application/json`  
**Autentikasi Admin:** `Authorization: Bearer <jwt_token>`  
**Sumber Data Referensi:** `sot_backend/database/demoData.sql`

---

## 1. Standard Response Envelope

Seluruh endpoint REST API **wajib** mengembalikan struktur JSON yang seragam:

### Respons Sukses
```json
{
  "success": true,
  "message": "Data program donasi berhasil diambil",
  "data": {},
  "meta": {
    "page": 1,
    "limit": 10,
    "total": 4
  }
}
```
*(Jika endpoint tidak memakai paginasi, `meta` bernilai `null` atau berisi ringkasan agregasi ringan).*

### Respons Error
```json
{
  "success": false,
  "message": "Email atau kata sandi salah",
  "data": null,
  "meta": {
    "code": "UNAUTHORIZED",
    "details": []
  }
}
```

---

## 2. HTTP Status Codes

| Kode | Arti | Penggunaan |
| :--- | :--- | :--- |
| `200 OK` | Berhasil | Pembacaan data (`GET`), pembaruan (`PUT`/`PATCH`), login sukses, verifikasi, health check. |
| `201 Created` | Data Dibuat | Pembuatan record baru (`POST /programs`, `POST /donations`, `POST /distributions`, `POST /articles`). |
| `400 Bad Request` | Request Tidak Valid | Format JSON rusak atau parameter wajib tidak valid. |
| `401 Unauthorized` | Belum Terautentikasi | Token JWT tidak ada, kedaluwarsa, atau kredensial login salah. |
| `403 Forbidden` | Akses Ditolak (RBAC) | Role tidak sesuai (mis. `Admin Konten` mengakses endpoint verifikasi pembayaran). |
| `404 Not Found` | Tidak Ditemukan | ID record (`PG-999`, `KS-99999`, dll.) tidak ditemukan di database. |
| `409 Conflict` | Konflik State/Duplikasi | Email sudah terdaftar, atau program tidak dapat dihapus karena memiliki donasi/penyaluran. |
| `422 Unprocessable Entity` | Validasi Bisnis Gagal | Nominal donasi < Rp 10.000, status transaksi sudah pernah diproses, atau dana penyaluran melebihi saldo kas. |
| `500 Internal Server Error` | Kesalahan Server | Kegagalan koneksi database atau pengecualian tak terduga. |

---

## 3. Health Check & Public Overview

### `GET /api/v1/health`
Memeriksa status layanan backend dan konektivitas pool `mysql2/promise`.
- **Auth:** Publik
- **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Kitasedekah.id API Service is healthy",
  "data": {
    "service": "kitasedekah-backend",
    "database": "connected",
    "timestamp": "2026-12-04T12:00:00.000Z"
  },
  "meta": null
}
```

### `GET /api/v1/public/overview`
Mengambil seluruh data ringkas untuk halaman Landing Page (`LandingPageModule.jsx`), termasuk statistik agregat, daftar program aktif, penyaluran terbaru, galeri kegiatan, kanal pembayaran, FAQ, dan konfigurasi identitas Pesantren.
- **Auth:** Publik
- **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Data ringkasan publik berhasil diambil",
  "data": {
    "stats": {
      "totalCollected": 85850000,
      "totalDistributed": 22700000,
      "totalBeneficiaries": 212
    },
    "organization": {
      "org_name": "Komunitas KitaSedekah.id",
      "umbrella_foundation": "Yayasan Pondok Pesantren Motivator Qur'an Islamic Boarding School",
      "org_location": "Ciampea, Kab. Bogor, Jawa Barat"
    },
    "paymentChannels": [
      {
        "id": "qris",
        "name": "QRIS Dinamis",
        "type": "Instant QR / E-Wallet",
        "fee": "Rp 0",
        "provider": "Payment Gateway Sandbox (Midtrans/Xendit)",
        "settlement": "Otomatis Real-time",
        "status": "Online",
        "icon": "QrCode"
      }
    ],
    "faqs": [
      {
        "id": 1,
        "q": "Bagaimana cara berdonasi di Kitasedekah.id?",
        "a": "Pilih kampanye sedekah yang ingin Anda bantu di katalog program..."
      }
    ]
  },
  "meta": null
}
```

---

## 4. Autentikasi & Manajemen Pengurus (Modul 1)

### `POST /api/v1/auth/login`
Login pengurus internal (`Admin Sedekah` atau `Admin Konten`).
- **Auth:** Publik
- **Request Body:**
```json
{
  "email": "ahmad.fauzi@kitasedekah.id",
  "password": "demo123"
}
```
- **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Login berhasil",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "USR-001",
      "name": "Ahmad Fauzi",
      "email": "ahmad.fauzi@kitasedekah.id",
      "role": "Admin Sedekah",
      "status": "Aktif",
      "avatar": "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=120&q=80",
      "phone": "0812-3456-7890"
    }
  },
  "meta": null
}
```

### `GET /api/v1/auth/me`
Mengambil profil pengurus yang sedang login berdasarkan Bearer token JWT.
- **Auth:** Bearer JWT (Semua role pengurus)

### `PATCH /api/v1/auth/password`
Mengubah kata sandi pengurus aktif.
- **Auth:** Bearer JWT (Semua role pengurus)
- **Request Body:** `{ "currentPassword": "demo123", "newPassword": "passwordBaru123" }`

### `GET /api/v1/users`
Daftar pengurus internal (`Admin Sedekah` & `Admin Konten`) dengan filter query `?q=...`.
- **Auth:** Bearer JWT (Semua role pengurus)
- **Response `200 OK`:** Daftar objek pengurus (`id`, `name`, `email`, `role`, `status`, `avatar`, `joinedDate`, `phone`, `address`, `bio`, `totalDonated`, `donationsCount`).

### `POST /api/v1/users`
Menambahkan akun pengurus baru.
- **Auth:** Bearer JWT (`Admin Sedekah`, `Admin Konten`)
- **Request Body:** `{ "name": "...", "email": "...", "password": "...", "role": "Admin Konten", "phone": "...", "address": "...", "bio": "..." }`

### `PUT /api/v1/users/:id` & `PATCH /api/v1/users/:id/status`
Memperbarui biodata/peran pengurus atau toggle status `Aktif` / `Nonaktif`.
- **Auth:** Bearer JWT (Pengurus)

### `GET /api/v1/donors` & `GET /api/v1/donors/:id`
Membaca direktori CRM donatur tamu (`seedDonors`) dan riwayat transaksinya.
- **Auth:** Bearer JWT (Pengurus)

---

## 5. Manajemen Program Donasi (Modul 2)

### `GET /api/v1/programs`
Daftar program sedekah. Mendukung query params `?category=...&status=...&q=...`.
- **Auth:** Publik
- **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Daftar program donasi berhasil diambil",
  "data": [
    {
      "id": "PG-001",
      "title": "Paket Pangan untuk Keluarga",
      "category": "Bantuan Pangan",
      "target": 25000000,
      "collected": 18450000,
      "days": 8,
      "status": "Aktif",
      "image": "https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85",
      "donors": 148,
      "description": "Penyaluran paket bahan pokok bergizi untuk 100+ keluarga dhuafa..."
    }
  ],
  "meta": {
    "total": 4
  }
}
```

### `GET /api/v1/programs/:id`
Detail lengkap program beserta daftar kabar penyaluran (`distributions`) dan doa donatur terverifikasi (`donations`).
- **Auth:** Publik

### `POST /api/v1/programs`
Membuat program kampanye sedekah baru.
- **Auth:** Bearer JWT (**Hanya `Admin Konten`**)
- **Request Body:**
```json
{
  "title": "Bantuan Mushaf & Kitab Santri Ciampea",
  "category": "Pendidikan",
  "target": 15000000,
  "days": 30,
  "status": "Aktif",
  "image": "https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=900&q=85",
  "description": "Pengadaan 200 mushaf Al-Qur'an hafalan untuk santri Ponpes Motivator Qur'an."
}
```
- **Response `201 Created`:** Mengembalikan objek program baru dengan ID otomatis (`PG-005`).

### `PUT /api/v1/programs/:id`
Memperbarui data program sedekah (target, tenggat, status, banner, deskripsi).
- **Auth:** Bearer JWT (**Hanya `Admin Konten`**)

### `DELETE /api/v1/programs/:id`
Menghapus program (ditolak dengan `409 Conflict` jika program memiliki transaksi atau penyaluran).
- **Auth:** Bearer JWT (**Hanya `Admin Konten`**)

---

## 6. Transaksi Donasi, Payment Gateway & Notifikasi WhatsApp (Modul 3 & 6)

### `POST /api/v1/donations`
Membuat transaksi sedekah baru dari halaman publik `/donasi` (*tanpa login*).
- **Auth:** Publik
- **Request Body:**
```json
{
  "programId": "PG-001",
  "amount": 100000,
  "isAnonymous": false,
  "donorName": "Fulan Bin Fulan",
  "donorPhone": "081234567890",
  "channel": "qris",
  "notes": "Semoga menjadi amal jariyah keluarga"
}
```
- **Response `201 Created`:**
```json
{
  "success": true,
  "message": "Transaksi donasi berhasil dibuat, silakan selesaikan pembayaran",
  "data": {
    "id": "KS-24082",
    "donor": "Fulan Bin Fulan",
    "phone": "081234567890",
    "programId": "PG-001",
    "program": "Paket Pangan untuk Keluarga",
    "amount": 100000,
    "method": "QRIS Dinamis",
    "channel": "qris",
    "gatewayRef": "PGW-QRIS-718293",
    "gatewayStatus": "Pending",
    "status": "Menunggu",
    "waNotified": false,
    "notes": "Semoga menjadi amal jariyah keluarga",
    "date": "2026-12-04T12:15:00.000Z"
  },
  "meta": null
}
```

### `GET /api/v1/donations/track?q=...`
Melacak status donasi mandiri di Landing Page berdasarkan ID Transaksi (`KS-24080`), nama donatur, atau nomor telepon/kontak.
- **Auth:** Publik

### `GET /api/v1/donations/:id/invoice`
Mengambil rincian nota sedekah digital resmi untuk halaman `/nota/:trxId` lengkap dengan metadata legalitas yayasan pesantren.
- **Auth:** Publik

### `POST /api/v1/donations/:id/simulate-payment`
Simulator pembayaran Sandbox dari halaman `/bayar/:trxId` (`action: "settlement"` atau `"expired"`).
- **Auth:** Publik
- **Request Body:** `{ "action": "settlement" }`
- **Response `200 OK`:** Status donasi berubah atomik menjadi `Terverifikasi`, `gatewayStatus: "Settlement"`, `programs.collected` & `programs.donors` bertambah, dan tercatat pada `webhook_logs`.

### `POST /api/v1/donations/webhook`
Endpoint callback server-to-server Payment Gateway (Midtrans Sandbox Webhook).
- **Auth:** Gateway Signature Verification
- **Request Body:** `{ "order_id": "KS-24081", "transaction_status": "settlement", "payment_type": "bank_transfer", "gross_amount": "250000.00" }`

### `GET /api/v1/donations`
Daftar seluruh transaksi donasi (Audit Log / Filter antrean verifikasi `?status=Menunggu&channel=bca_va&q=...`).
- **Auth:** Bearer JWT (**Hanya `Admin Sedekah`**)

### `POST /api/v1/donations/manual`
Pencatatan donasi manual/offline (kas tunai langsung ke sekretariat atau transfer bank manual).
- **Auth:** Bearer JWT (**Hanya `Admin Sedekah`**)

### `PATCH /api/v1/donations/:id/verify`
Otorisasi manual oleh `Admin Sedekah` untuk menyetujui atau menolak transaksi `Menunggu`. Menggunakan **SQL Transaction**.
- **Auth:** Bearer JWT (**Hanya `Admin Sedekah`**)
- **Request Body:**
```json
{
  "status": "Terverifikasi",
  "rejectionReason": null
}
```
- **Response `200 OK`:** Mengembalikan objek transaksi yang sudah terverifikasi dan memperbarui `programs.collected_amount`.

### `PUT /api/v1/donations/:id` & `DELETE /api/v1/donations/:id`
Mengedit koreksi data transaksi atau menghapus catatan transaksi.
- **Auth:** Bearer JWT (**Hanya `Admin Sedekah`**)

### `GET /api/v1/webhooks/logs`
Riwayat log event webhook Payment Gateway (`EVT-9021`, dsb.).
- **Auth:** Bearer JWT (**Hanya `Admin Sedekah`**)

### `POST /api/v1/whatsapp/send`
Mengirim atau mensimulasikan pengiriman notifikasi WhatsApp resmi via Fonnte API Sandbox, menyimpan ke `whatsapp_logs`, dan menandai `wa_notified = 1` pada transaksi.
- **Auth:** Bearer JWT (**Hanya `Admin Sedekah`**)
- **Request Body:**
```json
{
  "donationId": "KS-24080",
  "phone": "0813-8822-7711",
  "templateType": "receipt",
  "message": "Assalamu'alaikum Warahmatullahi Wabarakatuh, Bpk/Ibu Hamba Allah..."
}
```
- **Response `201 Created`:**
```json
{
  "success": true,
  "message": "Notifikasi WhatsApp resmi berhasil dikirim dan dicatat",
  "data": {
    "logId": 4,
    "donationId": "KS-24080",
    "recipientPhone": "0813-8822-7711",
    "templateType": "receipt",
    "deliveryStatus": "Sent",
    "gatewayProvider": "Fonnte API Sandbox"
  },
  "meta": null
}
```

### `GET /api/v1/whatsapp/logs`
Melihat riwayat pengiriman notifikasi WhatsApp ke donatur.
- **Auth:** Bearer JWT (**Hanya `Admin Sedekah`**)

---

## 7. Penyaluran Dana (BAST) & Laporan Keuangan (Modul 4)

### `GET /api/v1/distributions`
Daftar riwayat penyaluran dana mustahik. Mendukung filter `?programId=...&category=...&q=...`.
- **Auth:** Publik (untuk transparansi publik) & `Admin Sedekah`
- **Response `200 OK`:**
```json
{
  "success": true,
  "message": "Daftar penyaluran dana berhasil diambil",
  "data": [
    {
      "id": "SL-009",
      "programId": "PG-001",
      "program": "Paket Pangan untuk Keluarga",
      "recipient": "42 keluarga dhuafa — Cibinong",
      "category": "Fakir Miskin & Dhuafa",
      "bastRef": "BAST/2026/SL-009",
      "beneficiaryCount": 42,
      "amount": 6200000,
      "date": "2026-10-12",
      "status": "Tersalurkan",
      "documentation": "https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=85",
      "notes": "Penyaluran paket beras, minyak goreng, telur, dan lauk siap saji...",
      "validatedBy": "Yayasan Pondok Pesantren Motivator Qur'an"
    }
  ],
  "meta": {
    "total": 3,
    "totalBeneficiaries": 212
  }
}
```

### `GET /api/v1/distributions/:id`
Detail Berita Acara Serah Terima (BAST) penyaluran resmi.
- **Auth:** Publik & `Admin Sedekah`

### `POST /api/v1/distributions`
Mencatat realisasi penyaluran dana baru (otomatis menghasilkan `SL-xxx` dan `BAST/2026/SL-xxx`).
- **Auth:** Bearer JWT (**Hanya `Admin Sedekah`**)
- **Request Body:**
```json
{
  "programId": "PG-002",
  "recipient": "35 Santri Tahfidz Yatim — Ciampea",
  "category": "Santri & Pendidikan",
  "beneficiaryCount": 35,
  "amount": 3500000,
  "date": "2026-11-20",
  "documentation": "https://images.unsplash.com/photo-1509062522246-3755977927d7?auto=format&fit=crop&w=900&q=85",
  "notes": "Penyerahan kitab tafsir dan beasiswa makan santri Ponpes Motivator Qur'an."
}
```

### `PUT /api/v1/distributions/:id` & `DELETE /api/v1/distributions/:id`
Memperbarui atau menghapus data penyaluran.
- **Auth:** Bearer JWT (**Hanya `Admin Sedekah`**)

### `GET /api/v1/reports/financials`
Rekapitulasi akuntabilitas keuangan: Total Donasi Masuk Terverifikasi, Total Penyaluran, Saldo Kas Bersih (`SUM Terverifikasi - SUM Tersalurkan`), Rasio Penyerapan, dan breakdown saldo per program.
- **Auth:** Bearer JWT (**Hanya `Admin Sedekah`**)

---

## 8. Dashboard & Analitik (Modul 5)

### `GET /api/v1/dashboard/finance`
Statistik kas keuangan khusus `Admin Sedekah` (`totalVerifiedIn`, `pendingCount`, `totalDistributed`, `netBalance`, transaksi menunggu terbaru, tren mingguan/bulanan).
- **Auth:** Bearer JWT (**Hanya `Admin Sedekah`**)

### `GET /api/v1/dashboard/content`
Statistik publikasi khusus `Admin Konten` (`activeProgramsCount`, `publishedArticlesCount`, `draftArticlesCount`, `galleryPhotosCount`, `totalArticleViews`, progres program aktif).
- **Auth:** Bearer JWT (**Hanya `Admin Konten`**)

### `GET /api/v1/dashboard/analytics`
Statistik eksekutif gabungan (grafik bulanan arus masuk vs keluar, persentase per kategori program).
- **Auth:** Bearer JWT (Semua role pengurus)

---

## 9. Publikasi Kabar & Galeri Dokumentasi (Modul 7)

### `GET /api/v1/articles`
Daftar artikel berita & cerita. Mendukung filter `?category=...&status=...&q=...` (Publik hanya melihat `Terbit` secara default).
- **Auth:** Publik (read) / `Admin Konten` (all)

### `GET /api/v1/articles/:id`
Detail artikel berita (otomatis menambah `view_count + 1` saat diakses publik).
- **Auth:** Publik

### `POST /api/v1/articles`, `PUT /api/v1/articles/:id`, `DELETE /api/v1/articles/:id`
CRUD artikel berita & cerita lapangan (`Terbit` / `Draft`).
- **Auth:** Bearer JWT (**Hanya `Admin Konten`**)

### `GET /api/v1/activities`
Daftar foto galeri dokumentasi kegiatan lapangan. Mendukung filter `?programId=...&q=...`.
- **Auth:** Publik

### `POST /api/v1/activities`, `PUT /api/v1/activities/:id`, `DELETE /api/v1/activities/:id`
CRUD foto galeri kegiatan (`activities`).
- **Auth:** Bearer JWT (**Hanya `Admin Konten`**)

### `GET /api/v1/configs` & `PUT /api/v1/configs/:key`
Membaca atau memperbarui konfigurasi operasional platform (pengaturan identitas komunitas, pesantren pengayom, provider gateway).
- **Auth:** Publik (`GET` non-sensitif) / Bearer JWT (`PUT` oleh pengurus)
