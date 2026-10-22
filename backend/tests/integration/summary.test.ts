import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../../src/app';
import { setupTestDatabase, teardownTestDatabase } from '../testDb';
import { query } from '../../src/db';
import { config } from '../../src/config';

describe('Financial Summary Integration Tests', () => {
  let userAToken: string;
  let userAId: number;
  let userBToken: string;
  let userBId: number;

  beforeAll(async () => {
    await setupTestDatabase();

    const uA = await query(
      "INSERT INTO users (phone_number) VALUES ('+919999988881') RETURNING id, phone_number"
    );
    userAId = uA.rows[0].id;
    userAToken = jwt.sign(
      { userId: userAId, phoneNumber: uA.rows[0].phone_number },
      config.jwtSecret,
      { expiresIn: '1h' }
    );

    const uB = await query(
      "INSERT INTO users (phone_number) VALUES ('+919999988882') RETURNING id, phone_number"
    );
    userBId = uB.rows[0].id;
    userBToken = jwt.sign(
      { userId: userBId, phoneNumber: uB.rows[0].phone_number },
      config.jwtSecret,
      { expiresIn: '1h' }
    );

    // Setup specific loans for User A:
    // Loan 1: Pending, upcoming due date (2000 INR)
    await query(
      `INSERT INTO loans (user_id, friend_name, amount, due_date, status)
       VALUES ($1, 'Future Friend', 2000.00, '2099-01-01', 'pending')`,
      [userAId]
    );

    // Loan 2: Pending, past due date (1000 INR) -> OVERDUE
    await query(
      `INSERT INTO loans (user_id, friend_name, amount, due_date, status)
       VALUES ($1, 'Late Friend', 1000.00, '2020-01-01', 'pending')`,
      [userAId]
    );

    // Loan 3: Repaid, past due date (1500 INR) -> REPAID (MUST NOT count towards outstanding or overdue!)
    await query(
      `INSERT INTO loans (user_id, friend_name, amount, due_date, status, repaid_at)
       VALUES ($1, 'Repaid Friend', 1500.00, '2020-01-01', 'repaid', NOW())`,
      [userAId]
    );

    // Setup loan for User B (10000 INR) - Must NOT leak into User A's summary!
    await query(
      `INSERT INTO loans (user_id, friend_name, amount, due_date, status)
       VALUES ($1, 'User B Friend', 10000.00, '2020-01-01', 'pending')`,
      [userBId]
    );
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  it('should reject unauthenticated summary requests with 401', async () => {
    const res = await request(app).get('/api/summary');
    expect(res.status).toBe(401);
  });

  it('should correctly calculate financial aggregates for User A', async () => {
    const res = await request(app)
      .get('/api/summary')
      .set('Authorization', `Bearer ${userAToken}`);

    expect(res.status).toBe(200);

    // Total Lent = 2000 + 1000 + 1500 = 4500
    expect(res.body.totalLent).toBe(4500);

    // Total Repaid = 1500
    expect(res.body.totalRepaid).toBe(1500);

    // Outstanding Balance = 2000 (future) + 1000 (past) = 3000
    expect(res.body.outstandingBalance).toBe(3000);

    // Overdue Amount = 1000 (only pending past due date loan)
    // IMPORTANT: Repaid loan of 1500 must NOT be counted in overdue amount!
    expect(res.body.overdueAmount).toBe(1000);

    // Counts
    expect(res.body.loanCount).toBe(3);
    expect(res.body.pendingCount).toBe(2);
    expect(res.body.repaidCount).toBe(1);
  });

  it('should verify User B sees only their own summary and does not leak User A data', async () => {
    const res = await request(app)
      .get('/api/summary')
      .set('Authorization', `Bearer ${userBToken}`);

    expect(res.status).toBe(200);
    expect(res.body.totalLent).toBe(10000);
    expect(res.body.outstandingBalance).toBe(10000);
    expect(res.body.overdueAmount).toBe(10000);
    expect(res.body.totalRepaid).toBe(0);
    expect(res.body.loanCount).toBe(1);
    expect(res.body.pendingCount).toBe(1);
    expect(res.body.repaidCount).toBe(0);
  });
});
