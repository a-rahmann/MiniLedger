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
 * Allows injecting a test or custom pool for integration testing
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

export interface DatabaseConnectionInfo {
  host: string;
  port: number;
  database: string;
  serverTime: string;
}

/**
 * Actively tests connectivity to the configured PostgreSQL instance.
 * Throws an error if PostgreSQL is unreachable, credentials are wrong, or database doesn't exist.
 */
export async function verifyDatabaseConnection(): Promise<DatabaseConnectionInfo> {
  const currentPool = getPool();
  const client = await currentPool.connect();
  try {
    const res = await client.query(
      'SELECT NOW() AS server_time, current_database() AS db_name, inet_server_addr() AS srv_addr, inet_server_port() AS srv_port'
    );
    const row = res.rows[0];
    return {
      host: row.srv_addr || 'localhost',
      port: Number(row.srv_port || 5432),
      database: row.db_name || 'miniledger',
      serverTime: row.server_time instanceof Date ? row.server_time.toISOString() : String(row.server_time)
    };
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
