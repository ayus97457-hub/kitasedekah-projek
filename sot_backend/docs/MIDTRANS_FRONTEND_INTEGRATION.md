# Panduan Integrasi Midtrans untuk Frontend (`src/services/midtrans.js`)

Modul **`src/services/midtrans.js`** menyediakan helper siap pakai agar frontend React + Vite dapat mengonsumsi API Midtrans backend tanpa menyimpan `Server Key` di browser.

---

## 1. Endpoint Backend yang Dikonsumsi

| Method & Path | Auth | Kegunaan |
| :--- | :---: | :--- |
| `GET /api/v1/donations/midtrans-config` | Publik | Mengambil `{ configured, readyForPopup, mode, clientKey, snapScriptUrl }`. |
| `POST /api/v1/donations` | Publik | Membuat transaksi baru (`channel: null` untuk seluruh metode Midtrans Snap, atau ID channel spesifik) sekaligus menghasilkan `data.midtrans = { token, redirectUrl, mode, clientKey }`. |
| `POST /api/v1/donations/:id/snap-token` | Publik | Membuat atau menyegarkan Snap `token` & `redirectUrl` untuk transaksi berstatus `Menunggu`. |
| `GET /api/v1/donations/:id/midtrans-status` | Publik | Mengambil status langsung dari Midtrans Core API v2 dan menyinkronkan database secara atomik. |

---

## 2. Fungsi yang Tersedia di `src/services/midtrans.js`

```js
import {
  getMidtransConfig,
  createSnapSession,
  syncMidtransPaymentStatus,
  payWithMidtransSnap,
} from '../services/midtrans';
```

### A. `payWithMidtransSnap(options)` (Direkomendasikan)
Menangani dua mode secara otomatis:
1. Jika `clientKey` cocok dengan mode (`SB-Mid-client-...` untuk Sandbox atau `Mid-client-...` untuk Production), modul memuat `snap.js` secara dinamis lalu membuka popup `window.snap.pay(token, ...)`.
2. Jika `clientKey` kosong/belum disetel untuk Sandbox atau popup diblokir browser, otomatis membuka halaman resmi `redirectUrl` Midtrans Snap di tab baru.

```js
await payWithMidtransSnap({
  donationId: 'KS-24082',
  onSuccess: (_result, syncedDonation) => {
    // Otomatis tersinkron ke /nota/KS-24082
  },
  onPending: () => {},
  onError: () => {},
});
```

### B. `syncMidtransPaymentStatus(donationId)`
Digunakan pada tombol **"Cek Status Midtrans"** setelah donatur menyelesaikan pembayaran pada halaman redirect Midtrans Snap (sangat berguna di lingkungan lokal `localhost` di mana server Midtrans tidak bisa mengirim webhook langsung ke komputer lokal).

```js
const updated = await syncMidtransPaymentStatus('KS-24082');
// updated.status === 'Terverifikasi' jika sudah settlement di Midtrans
```

---

## 3. Environment Variables Opsional Frontend (`.env`)

Secara default, konfigurasi publik diambil otomatis dari `GET /api/v1/donations/midtrans-config`. Jika ingin override di frontend:

```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
VITE_MIDTRANS_IS_PRODUCTION=false
VITE_MIDTRANS_CLIENT_KEY=SB-Mid-client-xxxxxxxxxx
VITE_MIDTRANS_SNAP_JS_URL=https://app.sandbox.midtrans.com/snap/snap.js
```

---

## 4. Catatan Pengujian Lokal & Alur Browser yang Sudah Terverifikasi

1. **Validasi Konsistensi Key (`MIDTRANS_IS_PRODUCTION=false`):**
   - `GET /api/v1/donations/midtrans-config` memvalidasi kesesuaian prefix key Sandbox (`SB-Mid-server-`, `SB-Mid-client-`) dengan URL `sandbox.midtrans.com`, dan menolak konfigurasi campuran Sandbox/Production dengan kode `MIDTRANS_CONFIG_MISMATCH`.
   - Saat `MIDTRANS_CLIENT_KEY` dikosongkan (`readyForPopup: false`), frontend tetap dapat memproses pembayaran Sandbox melalui `redirectUrl` Midtrans Snap hosted checkout. Jika `MIDTRANS_CLIENT_KEY` Sandbox diisi (`SB-Mid-client-...`), `readyForPopup` menjadi `true` dan popup `snap.js` aktif.
2. **Alur Donasi Browser (`/donasi` -> `/bayar/:trxId` -> `/nota/:trxId`):**
   - Form `/donasi` mengirim `POST /api/v1/donations` (`method: 'Midtrans Snap'`, `channel: null`) -> backend mencatat transaksi `Menunggu` di `kitasedekah_db` dan membuat sesi Midtrans Snap (`token` + `redirectUrl`).
   - Halaman `/bayar/:trxId` menampilkan tombol **Buka Pembayaran Midtrans Snap**, **Cek Status Midtrans**, serta **Payment Gateway Sandbox Simulator** (`Simulasikan Pembayaran Berhasil` / `Batalkan Transaksi`) untuk pengujian cepat tanpa callback eksternal.
   - Setelah settlement (via **Cek Status Midtrans**, webhook `/api/v1/donations/webhook`, atau simulator), status berubah atomik menjadi `Terverifikasi`, saldo program bertambah, dan pengguna diarahkan ke `/nota/:trxId`.
