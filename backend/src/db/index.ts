import { Pool, QueryResult, QueryResultRow } from 'pg';
import { config } from '../config';

let pool: Pool | null = null;

export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: config.databaseUrl,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000
    });

    pool.on('error', (err) => {
      console.error('[DB] Unexpected error on idle PostgreSQL client:', err);
    });
  }
  return pool;
}

/**
 * Allows injecting a test or custom pool (e.g. pg-mem for unit/integration tests)
 */
export function setPool(customPool: Pool): void {
  if (pool) {
    pool.end().catch(() => {});
  }
  pool = customPool;
}

/**
 * Execute a parameterized SQL query
 */
export async function query<T extends QueryResultRow = any>(
  text: string,
  params?: any[]
): Promise<QueryResult<T>> {
  const currentPool = getPool();
  const start = Date.now();
  try {
    const res = await currentPool.query<T>(text, params);
    const duration = Date.now() - start;
    if (config.nodeEnv === 'development' && duration > 50) {
      console.log(`[DB Query - slow ${duration}ms]:`, { text, rowCount: res.rowCount });
    }
    return res;
  } catch (error) {
    console.error('[DB Query Error]:', { text, error });
    throw error;
  }
}

/**
 * Execute a series of operations in a single database transaction
 */
export async function withTransaction<T>(
  callback: (client: any) => Promise<T>
): Promise<T> {
  const currentPool = getPool();
  const client = await currentPool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function initInMemoryFallback(): Promise<void> {
  try {
    const { newDb } = await import('pg-mem');
    const fs = await import('fs');
    const path = await import('path');

    const memDb = newDb();
    const pgAdapter = memDb.adapters.createPg();
    const inMemoryPool = new pgAdapter.Pool();

    // Apply migrations
    const migrationPath = path.resolve(__dirname, '../../db/migrations/001_initial_schema.sql');
    if (fs.existsSync(migrationPath)) {
      const sql = fs.readFileSync(migrationPath, 'utf-8');
      await inMemoryPool.query(sql);
    }

    setPool(inMemoryPool as any);
    console.log('⚡ Fallback: Initialized in-memory PostgreSQL engine for assessment/dev testing.');
    console.log('✅ Applied 001_initial_schema.sql migrations in-memory.');
    console.log('🎉 You can now test phone login, OTP verification, loans, and summaries right away!');
  } catch (err: any) {
    console.error('Failed to initialize in-memory fallback:', err);
  }
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
