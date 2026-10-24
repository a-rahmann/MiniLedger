import { setPool, closePool } from '../src/db';
import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';

let realPool: Pool | null = null;
let memDb: any = null;

/**
 * Prepares the test database.
 * If TEST_DATABASE_URL is provided, connects to a real PostgreSQL test database.
 * Otherwise, uses the isolated test-only pg-mem adapter for headless unit tests.
 */
export async function setupTestDatabase(): Promise<void> {
  const migrationPath = path.resolve(__dirname, '../db/migrations/001_initial_schema.sql');
  const migrationSql = fs.readFileSync(migrationPath, 'utf-8');

  if (process.env.TEST_DATABASE_URL) {
    realPool = new Pool({
      connectionString: process.env.TEST_DATABASE_URL,
      max: 5,
      connectionTimeoutMillis: 5000
    });

    await realPool.query(migrationSql);
    await realPool.query('TRUNCATE users, loans, loan_repayments CASCADE');

    setPool(realPool as any);
    return;
  }

  // Isolated in-memory fallback for test-only execution
  const { newDb } = await import('pg-mem');
  memDb = newDb();

  memDb.public.registerFunction({
    name: 'current_database',
    implementation: () => 'miniledger_test'
  });

  const pgAdapter = memDb.adapters.createPg();
  const testPool = new pgAdapter.Pool();

  await testPool.query(migrationSql);
  setPool(testPool as any);
}

export async function teardownTestDatabase(): Promise<void> {
  await closePool();
  if (realPool) {
    await realPool.end().catch(() => {});
    realPool = null;
  }
  memDb = null;
}
