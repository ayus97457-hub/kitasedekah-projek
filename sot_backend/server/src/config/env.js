import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const REQUIRED_ENV_VARS = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET'];

const missingVars = REQUIRED_ENV_VARS.filter((key) => {
  const value = process.env[key];
  return typeof value !== 'string' || value.trim() === '';
});

if (missingVars.length > 0) {
  throw new Error(
    `Konfigurasi environment belum lengkap. Variabel wajib yang kosong/tidak ditemukan: ${missingVars.join(', ')}`
  );
}

const parsedPort = Number(process.env.PORT || 5000);
const parsedDbPort = Number(process.env.DB_PORT || 3306);

if (Number.isNaN(parsedPort) || parsedPort <= 0) {
  throw new Error('PORT pada environment harus berupa angka port yang valid.');
}

if (Number.isNaN(parsedDbPort) || parsedDbPort <= 0) {
  throw new Error('DB_PORT pada environment harus berupa angka port yang valid.');
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: (process.env.NODE_ENV || 'development') === 'production',
  port: parsedPort,
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  db: {
    host: process.env.DB_HOST.trim(),
    port: parsedDbPort,
    user: process.env.DB_USER.trim(),
    password: process.env.DB_PASSWORD ?? '',
    database: process.env.DB_NAME.trim(),
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  },
  fonnte: {
    token: (process.env.FONNTE_TOKEN || '').trim(),
    apiUrl: (process.env.FONNTE_API_URL || 'https://api.fonnte.com/send').trim(),
    deviceUrl: (process.env.FONNTE_DEVICE_URL || 'https://api.fonnte.com/device').trim(),
    countryCode: (process.env.FONNTE_COUNTRY_CODE || '62').trim(),
  },
  midtrans: {
    isProduction:
      String(process.env.MIDTRANS_IS_PRODUCTION || 'false').toLowerCase() === 'true',
    serverKey: (process.env.MIDTRANS_SERVER_KEY || '').trim(),
    clientKey: (process.env.MIDTRANS_CLIENT_KEY || '').trim(),
    secretKey: (process.env.MIDTRANS_SECRET_KEY || '').trim(),
    snapUrl: (
      process.env.MIDTRANS_SNAP_URL ||
      (String(process.env.MIDTRANS_IS_PRODUCTION || 'false').toLowerCase() === 'true'
        ? 'https://app.midtrans.com/snap/v1/transactions'
        : 'https://app.sandbox.midtrans.com/snap/v1/transactions')
    ).trim(),
    apiUrl: (
      process.env.MIDTRANS_API_URL ||
      (String(process.env.MIDTRANS_IS_PRODUCTION || 'false').toLowerCase() === 'true'
        ? 'https://api.midtrans.com/v2'
        : 'https://api.sandbox.midtrans.com/v2')
    ).trim(),
  },
};
