import { newDb, IMemoryDb } from 'pg-mem';
import { setPool, closePool } from '../src/db';
import fs from 'fs';
import path from 'path';

let memDb: IMemoryDb | null = null;

export async function setupTestDatabase(): Promise<void> {
  memDb = newDb();

  const pgAdapter = memDb.adapters.createPg();
  const pool = new pgAdapter.Pool();

  // Apply migrations to in-memory database
  const migrationPath = path.resolve(__dirname, '../db/migrations/001_initial_schema.sql');
  const sql = fs.readFileSync(migrationPath, 'utf-8');
  await pool.query(sql);

  // Set the pool in src/db
  setPool(pool as any);
}

export async function teardownTestDatabase(): Promise<void> {
  await closePool();
  memDb = null;
}
