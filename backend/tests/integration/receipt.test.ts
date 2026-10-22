import request from 'supertest';
import jwt from 'jsonwebtoken';
import path from 'path';
import fs from 'fs';
import { app } from '../../src/app';
import { setupTestDatabase, teardownTestDatabase } from '../testDb';
import { query } from '../../src/db';
import { config } from '../../src/config';

describe('Receipt Upload Integration Tests', () => {
  let user1Token: string;
  let user1Id: number;
  let user2Token: string;
  let user2Id: number;
  let testImagePath: string;

  beforeAll(async () => {
    await setupTestDatabase();

    const u1 = await query(
      "INSERT INTO users (phone_number) VALUES ('+919876543291') RETURNING id, phone_number"
    );
    user1Id = u1.rows[0].id;
    user1Token = jwt.sign(
      { userId: user1Id, phoneNumber: u1.rows[0].phone_number },
      config.jwtSecret,
      { expiresIn: '1h' }
    );

    const u2 = await query(
      "INSERT INTO users (phone_number) VALUES ('+919876543292') RETURNING id, phone_number"
    );
    user2Id = u2.rows[0].id;
    user2Token = jwt.sign(
      { userId: user2Id, phoneNumber: u2.rows[0].phone_number },
      config.jwtSecret,
      { expiresIn: '1h' }
    );

    // Create a temporary mock image for testing
    testImagePath = path.join(config.uploadDir, 'test-receipt.png');
    const dummyPng = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );
    fs.writeFileSync(testImagePath, dummyPng);
  });

  afterAll(async () => {
    if (fs.existsSync(testImagePath)) {
      fs.unlinkSync(testImagePath);
    }
    await teardownTestDatabase();
  });

  it('should upload a receipt image for a loan and persist receipt_path', async () => {
    // 1. Create a loan
    const createRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ friendName: 'Kunal', amount: 3500, dueDate: '2026-11-30' });

    const loanId = createRes.body.loan.id;

    // 2. Upload receipt image
    const uploadRes = await request(app)
      .post(`/api/loans/${loanId}/receipt`)
      .set('Authorization', `Bearer ${user1Token}`)
      .attach('receipt', testImagePath);

    expect(uploadRes.status).toBe(200);
    expect(uploadRes.body.loan.receiptPath).toBeDefined();

    // 3. Retrieve receipt safely as owner
    const fetchRes = await request(app)
      .get(`/api/loans/${loanId}/receipt`)
      .set('Authorization', `Bearer ${user1Token}`);

    expect(fetchRes.status).toBe(200);
    expect(fetchRes.headers['content-type']).toContain('image/png');
  });

  it('should prevent User 2 from downloading User 1 receipt (unauthorized access protection)', async () => {
    // Create loan for User 1
    const createRes = await request(app)
      .post('/api/loans')
      .set('Authorization', `Bearer ${user1Token}`)
      .send({ friendName: 'Deepak', amount: 4000, dueDate: '2026-12-01' });

    const loanId = createRes.body.loan.id;

    await request(app)
      .post(`/api/loans/${loanId}/receipt`)
      .set('Authorization', `Bearer ${user1Token}`)
      .attach('receipt', testImagePath);

    // User 2 attempts to fetch User 1's receipt
    const crossFetchRes = await request(app)
      .get(`/api/loans/${loanId}/receipt`)
      .set('Authorization', `Bearer ${user2Token}`);

    expect(crossFetchRes.status).toBe(404);
  });
});
