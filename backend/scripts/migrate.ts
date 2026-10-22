import fs from 'fs';
import path from 'path';
import { getPool, query, closePool } from '../src/db';

export async function runMigrations() {
  console.log('[Migration] Starting database migrations...');
  try {
    // 1. Ensure migrations table exists
    await query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        migration_name VARCHAR(255) NOT NULL UNIQUE,
        applied_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // 2. Read migration files
    const migrationsDir = path.resolve(__dirname, '../db/migrations');
    if (!fs.existsSync(migrationsDir)) {
      console.log('[Migration] No migrations directory found.');
      return;
    }

    const files = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    for (const file of files) {
      const alreadyApplied = await query(
        'SELECT id FROM schema_migrations WHERE migration_name = $1',
        [file]
      );

      if (alreadyApplied.rows.length > 0) {
        console.log(`[Migration] Skipping ${file} (already applied)`);
        continue;
      }

      console.log(`[Migration] Applying ${file}...`);
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
      
      // Execute the migration SQL
      await query(sql);

      // Record migration
      await query(
        'INSERT INTO schema_migrations (migration_name) VALUES ($1)',
        [file]
      );
      console.log(`[Migration] Successfully applied ${file}`);
    }

    console.log('[Migration] All migrations completed successfully.');
  } catch (error) {
    console.error('[Migration] Failed to run migrations:', error);
    throw error;
  }
}

if (require.main === module) {
  runMigrations()
    .then(() => closePool())
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
