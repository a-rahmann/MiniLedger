import request from 'supertest';
import { app } from '../../src/app';
import { setupTestDatabase, teardownTestDatabase } from '../testDb';
import { setPool, closePool } from '../../src/db';
import { Pool } from 'pg';

describe('Database Connection & Health Integration Tests', () => {
  beforeEach(async () => {
    await setupTestDatabase();
  });

  afterEach(async () => {
    await teardownTestDatabase();
  });

  it('GET /api/health should return 200 and database connected when DB is reachable', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBeDefined();
    expect(res.body.database.status).toBe('connected');
  });

  it('GET /api/health should return 503 and disconnected when DB query fails', async () => {
    // Inject a broken pool that rejects queries
    const brokenPool = {
      query: jest.fn().mockRejectedValue(new Error('Connection terminated unexpectedly')),
      connect: jest.fn().mockRejectedValue(new Error('Connection refused')),
      end: jest.fn().mockResolvedValue(undefined),
      on: jest.fn()
    };

    setPool(brokenPool as any);

    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('error');
    expect(res.body.database.status).toBe('disconnected');
  });

  it('verifyDatabaseConnection should reject when PostgreSQL is not reachable', async () => {
    // Test with a non-existent port
    const unreachablePool = new Pool({
      connectionString: 'postgresql://postgres:wrong_password@127.0.0.1:54399/non_existent_db',
      connectionTimeoutMillis: 500
    });

    setPool(unreachablePool);

    const { verifyDatabaseConnection } = await import('../../src/db');
    await expect(verifyDatabaseConnection()).rejects.toThrow();

    await closePool();
  });
});
