import { app } from './app';
import { config } from './config';
import { getPool, closePool } from './db';

const server = app.listen(config.port, '0.0.0.0', async () => {
  console.log('========================================================');
  console.log(`🚀 MiniLedger Backend Server is running!`);
  console.log(`📡 Local URL:             http://localhost:${config.port}`);
  console.log(`📱 Android Emulator URL:  http://10.0.2.2:${config.port}`);
  console.log(`🌐 Bound Host:            0.0.0.0 (Accepts LAN / Emulator)`);
  console.log(`⚙️  Environment:           ${config.nodeEnv}`);
  console.log('========================================================');

  // Verify PostgreSQL database connectivity or activate zero-config in-memory mode
  try {
    const pool = getPool();
    const res = await pool.query('SELECT NOW() AS current_time');
    console.log(`✅ Connected to PostgreSQL database successfully at ${res.rows[0].current_time}`);
  } catch (dbError: any) {
    console.warn(`⚠️  PostgreSQL connection failed (${dbError.message || 'Server not reachable on port 5432'}).`);
    console.log('🔄 Activating zero-configuration in-memory PostgreSQL mode for immediate testing...');
    const { initInMemoryFallback } = await import('./db');
    await initInMemoryFallback();
  }
});

// Graceful shutdown
const shutdown = async (signal: string) => {
  console.log(`\n[Server] Received ${signal}. Gracefully shutting down...`);
  server.close(async () => {
    console.log('[Server] HTTP server closed.');
    await closePool();
    console.log('[DB] PostgreSQL pool closed.');
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
