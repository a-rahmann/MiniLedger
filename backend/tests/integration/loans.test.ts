import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../../src/app';
import { setupTestDatabase, teardownTestDatabase } from '../testDb';
import { query } from '../../src/db';
import { config } from '../../src/config';

describe('Loan Integration Tests', () => {
  let user1Token: string;
  let user1Id: number;
  let user2Token: string;
  let user2Id: number;

  beforeAll(async () => {
    await setupTestDatabase();

    // Create 2 test users
    const u1 = await query(
      "INSERT INTO users (phone_number) VALUES ('+919876543211') RETURNING id, phone_number"
    );
    user1Id = u1.rows[0].id;
    user1Token = jwt.sign(
      { userId: user1Id, phoneNumber: u1.rows[0].phone_number },
      config.jwtSecret,
      { expiresIn: '1h' }
    );

    const u2 = await query(
      "INSERT INTO users (phone_number) VALUES ('+919876543222') RETURNING id, phone_number"
    );
    user2Id = u2.rows[0].id;
    user2Token = jwt.sign(
      { userId: user2Id, phoneNumber: u2.rows[0].phone_number },
      config.jwtSecret,
      { expiresIn: '1h' }
    );
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  describe('POST /api/loans', () => {
    it('should reject unauthenticated requests with 401', async () => {
      const res = await request(app).post('/api/loans').send({
        friendName: 'Rahul',
        amount: 1000,
        dueDate: '2026-11-01'
      });
      expect(res.status).toBe(401);
    });

    it('should reject missing friend name with 400', async () => {
      const res = await request(app)
        .post('/api/loans')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({
          friendName: '',
          amount: 1000,
          dueDate: '2026-11-01'
        });

      expect(res.status).toBe(400);
      expect(res.body.error.message).toContain("Friend's name");
    });

    it('should reject non-positive or invalid amounts with 400', async () => {
      const resZero = await request(app)
        .post('/api/loans')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ friendName: 'Rahul', amount: 0, dueDate: '2026-11-01' });
      expect(resZero.status).toBe(400);

      const resNegative = await request(app)
        .post('/api/loans')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ friendName: 'Rahul', amount: -500, dueDate: '2026-11-01' });
      expect(resNegative.status).toBe(400);

      const resDecimals = await request(app)
        .post('/api/loans')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ friendName: 'Rahul', amount: 50.123, dueDate: '2026-11-01' });
      expect(resDecimals.status).toBe(400);
    });

    it('should reject invalid dates with 400', async () => {
      const res = await request(app)
        .post('/api/loans')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ friendName: 'Rahul', amount: 1000, dueDate: 'invalid-date' });
      expect(res.status).toBe(400);
    });

    it('should successfully create a pending loan', async () => {
      const res = await request(app)
        .post('/api/loans')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({
          friendName: 'Aakash',
          amount: 2500,
          dueDate: '2026-12-15'
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.loan.friendName).toBe('Aakash');
      expect(res.body.loan.amount).toBe(2500);
      expect(res.body.loan.status).toBe('pending');
      expect(res.body.loan.dueDate).toBe('2026-12-15');
      expect(res.body.loan.isOverdue).toBe(false);
    });

    it('should mark a loan with past due date as overdue', async () => {
      const res = await request(app)
        .post('/api/loans')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({
          friendName: 'Sanjay',
          amount: 1500,
          dueDate: '2020-01-01'
        });

      expect(res.status).toBe(201);
      expect(res.body.loan.isOverdue).toBe(true);
    });
  });

  describe('GET /api/loans and GET /api/loans/:id', () => {
    it('should list only loans belonging to the authenticated user', async () => {
      // User 2 creates a loan
      await request(app)
        .post('/api/loans')
        .set('Authorization', `Bearer ${user2Token}`)
        .send({ friendName: 'User2Friend', amount: 500, dueDate: '2026-11-20' });

      // User 1 lists loans
      const res1 = await request(app)
        .get('/api/loans')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(res1.status).toBe(200);
      expect(res1.body.loans.length).toBeGreaterThanOrEqual(2);
      // Ensure none belong to User 2
      for (const loan of res1.body.loans) {
        expect(loan.userId).toBe(user1Id);
      }
    });

    it('should prevent User 2 from accessing User 1 loan (cross-user isolation)', async () => {
      // Create loan for User 1
      const created = await request(app)
        .post('/api/loans')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ friendName: 'PrivateFriend', amount: 3000, dueDate: '2026-11-11' });

      const loanId = created.body.loan.id;

      // User 2 attempts to get User 1's loan
      const crossRes = await request(app)
        .get(`/api/loans/${loanId}`)
        .set('Authorization', `Bearer ${user2Token}`);

      expect(crossRes.status).toBe(404);
      expect(crossRes.body.error.message).toContain('not found');
    });
  });

  describe('PATCH /api/loans/:id/repay', () => {
    it('should mark a pending loan as repaid and update repaid_at', async () => {
      const created = await request(app)
        .post('/api/loans')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ friendName: 'Rohan', amount: 1200, dueDate: '2026-10-15' });

      const loanId = created.body.loan.id;

      const repayRes = await request(app)
        .patch(`/api/loans/${loanId}/repay`)
        .set('Authorization', `Bearer ${user1Token}`);

      expect(repayRes.status).toBe(200);
      expect(repayRes.body.loan.status).toBe('repaid');
      expect(repayRes.body.loan.repaidAt).toBeDefined();
      expect(repayRes.body.loan.isOverdue).toBe(false);

      // Verify second repayment attempt is rejected
      const repeatRes = await request(app)
        .patch(`/api/loans/${loanId}/repay`)
        .set('Authorization', `Bearer ${user1Token}`);

      expect(repeatRes.status).toBe(400);
      expect(repeatRes.body.error.message).toContain('already been marked as repaid');
    });

    it('should reject repayment attempt by a different user', async () => {
      const created = await request(app)
        .post('/api/loans')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ friendName: 'Vikram', amount: 800, dueDate: '2026-12-01' });

      const loanId = created.body.loan.id;

      const crossRepayRes = await request(app)
        .patch(`/api/loans/${loanId}/repay`)
        .set('Authorization', `Bearer ${user2Token}`);

      expect(crossRepayRes.status).toBe(404);
    });
  });
});
