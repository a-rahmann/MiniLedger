import { app } from './app';
import { config, getSanitizedDatabaseTarget } from './config';
import { verifyDatabaseConnection, closePool } from './db';

let server: any = null;

async function start() {
  console.log('========================================================');
  console.log('MiniLedger Backend — Connecting to Database...');
  console.log(`Target: ${getSanitizedDatabaseTarget()}`);
  console.log('========================================================');

  // Verify real PostgreSQL database connectivity BEFORE listening
  try {
    const dbInfo = await verifyDatabaseConnection();
    console.log('========================================================');
    console.log('✅ Connected to PostgreSQL database successfully!');
    console.log(`   Database:    ${dbInfo.database}`);
    console.log(`   Server Time: ${dbInfo.serverTime}`);
    console.log('========================================================');
  } catch (dbError: any) {
    console.error('\n========================================================');
    console.error('❌ CRITICAL ERROR: PostgreSQL Connection Failed!');
    console.error('========================================================');
    console.error(`Error: ${dbError.message || dbError}`);
    if (dbError.code) {
      console.error(`PostgreSQL Error Code: ${dbError.code}`);
    }
    console.error(`Configured Target: ${getSanitizedDatabaseTarget()}`);
    console.error('\nThe backend CANNOT start without a reachable PostgreSQL database.');
    console.error('In-memory database fallbacks have been removed to guarantee data persistence.');
    console.error('\nActionable Steps to Resolve:');
    console.error('1. Ensure PostgreSQL is installed and running on Windows:');
    console.error('   powershell: Get-Service -Name "*postgres*"');
    console.error('   powershell: Start-Service postgresql-x64-*');
    console.error('2. Verify your database and credentials in backend/.env:');
    console.error('   DATABASE_URL=postgresql://<user>:<password>@localhost:5432/miniledger');
    console.error('3. If the database does not exist, create it:');
    console.error('   psql -U postgres -c "CREATE DATABASE miniledger;"');
    console.error('4. Run the schema migrations:');
    console.error('   npm run db:migrate');
    console.error('========================================================\n');

    await closePool();
    process.exit(1);
  }

  server = app.listen(config.port, '0.0.0.0', () => {
    console.log('========================================================');
    console.log(`🚀 MiniLedger Backend Server is running!`);
    console.log(`📡 Local URL:             http://localhost:${config.port}`);
    console.log(`📱 Android Emulator URL:  http://10.0.2.2:${config.port}`);
    console.log(`🌐 Bound Host:            0.0.0.0 (Accepts LAN / Emulator)`);
    console.log(`⚙️  Environment:           ${config.nodeEnv}`);
    console.log('========================================================');
  });
}

// Graceful shutdown
const shutdown = async (signal: string) => {
  console.log(`\n[Server] Received ${signal}. Gracefully shutting down...`);
  if (server) {
    server.close(async () => {
      console.log('[Server] HTTP server closed.');
      await closePool();
      console.log('[DB] PostgreSQL pool closed.');
      process.exit(0);
    });
  } else {
    await closePool();
    process.exit(0);
  }
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

start().catch(async (err) => {
  console.error('[Server] Fatal startup error:', err);
  await closePool();
  process.exit(1);
});
