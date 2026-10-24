import fs from 'fs';
import path from 'path';
import { query, verifyDatabaseConnection, closePool } from '../src/db';
import { getSanitizedDatabaseTarget } from '../src/config';

export async function runMigrations() {
  console.log('========================================================');
  console.log('[Migration] MiniLedger Database Migrator');
  console.log(`[Migration] Target Database: ${getSanitizedDatabaseTarget()}`);
  console.log('========================================================');

  try {
    // 1. Verify connection
    const dbInfo = await verifyDatabaseConnection();
    console.log(`[Migration] ✅ Connected to PostgreSQL database: ${dbInfo.database}`);

    // 2. Ensure migrations table exists
    await query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        migration_name VARCHAR(255) NOT NULL UNIQUE,
        applied_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 3. Read migration files
    const migrationsDir = path.resolve(__dirname, '../db/migrations');
    if (!fs.existsSync(migrationsDir)) {
      console.log('[Migration] No migrations directory found.');
      return;
    }

    const files = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    let appliedCount = 0;
    for (const file of files) {
      const alreadyApplied = await query(
        'SELECT id FROM schema_migrations WHERE migration_name = $1',
        [file]
      );

      if (alreadyApplied.rows.length > 0) {
        console.log(`[Migration] ⏩ Skipping ${file} (already applied)`);
        continue;
      }

      console.log(`[Migration] 🚀 Applying ${file}...`);
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');

      // Execute migration in database
      await query(sql);

      // Record applied migration
      await query(
        'INSERT INTO schema_migrations (migration_name) VALUES ($1)',
        [file]
      );
      appliedCount++;
      console.log(`[Migration] ✅ Successfully applied ${file}`);
    }

    console.log('========================================================');
    if (appliedCount === 0) {
      console.log('[Migration] All migrations are up to date. No new migrations to apply.');
    } else {
      console.log(`[Migration] Done! ${appliedCount} migration(s) applied successfully.`);
    }
    console.log('========================================================');
  } catch (error: any) {
    console.error('\n========================================================');
    console.error('[Migration] ❌ Migration failed!');
    console.error(`Error: ${error.message || error}`);
    if (error.code) {
      console.error(`PostgreSQL Error Code: ${error.code}`);
    }
    console.error('\nTroubleshooting:');
    console.error('1. Ensure PostgreSQL service is running on Windows.');
    console.error('2. Ensure the database "miniledger" has been created:');
    console.error('   psql -U postgres -c "CREATE DATABASE miniledger;"');
    console.error('3. Check credentials in backend/.env.');
    console.error('========================================================\n');
    throw error;
  }
}

if (require.main === module) {
  runMigrations()
    .then(() => closePool())
    .catch(async () => {
      await closePool();
      process.exit(1);
    });
}
