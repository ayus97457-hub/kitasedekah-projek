import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function parseMysqlUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  try {
    const url = new URL(rawUrl);
    if (!url.protocol.startsWith('mysql')) return null;
    return {
      host: url.hostname,
      port: url.port ? Number(url.port) : 3306,
      user: decodeURIComponent(url.username || ''),
      password: decodeURIComponent(url.password || ''),
      database: url.pathname.replace(/^\//, ''),
    };
  } catch {
    return null;
  }
}

const urlDb = parseMysqlUrl(process.env.MYSQL_URL || process.env.DATABASE_URL);

const resolvedDbHost = (
  process.env.DB_HOST ||
  process.env.MYSQLHOST ||
  process.env.MYSQL_HOST ||
  urlDb?.host ||
  ''
).trim();

const resolvedDbPortRaw =
  process.env.DB_PORT ||
  process.env.MYSQLPORT ||
  process.env.MYSQL_PORT ||
  urlDb?.port ||
  3306;

const resolvedDbUser = (
  process.env.DB_USER ||
  process.env.MYSQLUSER ||
  process.env.MYSQL_USER ||
  urlDb?.user ||
  ''
).trim();

const resolvedDbPassword =
  process.env.DB_PASSWORD ??
  process.env.MYSQLPASSWORD ??
  process.env.MYSQL_PASSWORD ??
  urlDb?.password ??
  '';

const resolvedDbName = (
  process.env.DB_NAME ||
  process.env.MYSQLDATABASE ||
  process.env.MYSQL_DATABASE ||
  urlDb?.database ||
  ''
).trim();

const missingFields = [];
if (!resolvedDbHost) missingFields.push('DB_HOST / MYSQLHOST');
if (!resolvedDbUser) missingFields.push('DB_USER / MYSQLUSER');
if (!resolvedDbName) missingFields.push('DB_NAME / MYSQLDATABASE');
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim() === '') {
  missingFields.push('JWT_SECRET');
}

if (missingFields.length > 0) {
  throw new Error(
    `Konfigurasi environment belum lengkap. Variabel wajib yang kosong/tidak ditemukan: ${missingFields.join(', ')}`
  );
}

const parsedPort = Number(process.env.PORT || 5000);
const parsedDbPort = Number(resolvedDbPortRaw);

if (Number.isNaN(parsedPort) || parsedPort <= 0) {
  throw new Error('PORT pada environment harus berupa angka port yang valid.');
}

if (Number.isNaN(parsedDbPort) || parsedDbPort <= 0) {
  throw new Error('DB_PORT / MYSQLPORT pada environment harus berupa angka port yang valid.');
}

const rawCorsOrigins = (
  process.env.CORS_ORIGIN ||
  'http://localhost:5173,https://*.vercel.app'
)
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

if (
  !rawCorsOrigins.includes('*') &&
  !rawCorsOrigins.includes('https://*.vercel.app')
) {
  rawCorsOrigins.push('https://*.vercel.app');
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: (process.env.NODE_ENV || 'development') === 'production',
  host: (process.env.HOST || '0.0.0.0').trim(),
  port: parsedPort,
  corsOrigins: rawCorsOrigins,
  db: {
    host: resolvedDbHost,
    port: parsedDbPort,
    user: resolvedDbUser,
    password: resolvedDbPassword,
    database: resolvedDbName,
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
