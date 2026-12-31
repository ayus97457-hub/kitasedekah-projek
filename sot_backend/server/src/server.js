import app from './app.js';
import { closeDatabasePool, testDatabaseConnection } from './config/db.js';
import { env } from './config/env.js';
import { initializeDatabaseIfEmpty } from './config/initDatabase.js';

let server;
let isShuttingDown = false;

async function startServer() {
  try {
    await testDatabaseConnection();
    console.log(
      `[DB] Terhubung ke MySQL (${env.db.host}:${env.db.port}/${env.db.database})`
    );
    await initializeDatabaseIfEmpty();
  } catch (error) {
    console.warn(
      `[DB] Peringatan awal koneksi MySQL gagal: ${error.message}`
    );
  }

  server = app.listen(env.port, env.host, () => {
    console.log(
      `[Server] Kitasedekah.id Backend berjalan di http://${env.host}:${env.port} (${env.nodeEnv})`
    );
  });
}

async function shutdown(signal) {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  console.log(`[Server] Menerima sinyal ${signal}, menutup server dan pool database...`);

  const closePool = async () => {
    try {
      await closeDatabasePool();
      console.log('[DB] Pool koneksi MySQL ditutup.');
    } catch (error) {
      console.error('[DB] Gagal menutup pool koneksi MySQL:', error.message);
    }
  };

  if (server) {
    server.close(async () => {
      await closePool();
      process.exit(0);
    });
  } else {
    await closePool();
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('[UnhandledRejection]', reason);
});

startServer();
