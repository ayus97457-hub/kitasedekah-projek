import {
  checkDatabaseHealth,
  listDatabaseTables,
} from '../repositories/healthRepository.js';
import { AppError } from '../utils/appError.js';

const CORE_TABLES = [
  'users',
  'donors',
  'payment_channels',
  'program_categories',
  'programs',
  'donations',
  'distributions',
  'activities',
  'articles',
  'faqs',
  'platform_configs',
  'webhook_logs',
  'whatsapp_logs',
  'user_sessions',
  'admin_tasks',
];

/**
 * Memeriksa konektivitas database, kelengkapan tabel SOT, dan status runtime service.
 */
export async function getHealthStatus() {
  const dbCheck = await checkDatabaseHealth();
  if (dbCheck.db_ok !== 1) {
    throw new AppError(
      'Pemeriksaan kesehatan basis data gagal',
      500,
      'DATABASE_UNAVAILABLE'
    );
  }

  const tables = await listDatabaseTables();
  const tableSet = new Set(tables);
  const missingTables = CORE_TABLES.filter((tableName) => !tableSet.has(tableName));

  return {
    service: 'kitasedekah-backend',
    database: 'connected',
    mysqlVersion: dbCheck.mysql_version,
    uptimeSeconds: Math.floor(process.uptime()),
    tablesCount: tables.length,
    expectedTablesCount: CORE_TABLES.length,
    schemaReady: missingTables.length === 0,
    missingTables,
    timestamp: new Date().toISOString(),
  };
}
