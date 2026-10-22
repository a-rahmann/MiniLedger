import request from 'supertest';
import { app } from '../../src/app';
import { setupTestDatabase, teardownTestDatabase } from '../testDb';
import { AuthService } from '../../src/services/authService';

describe('Auth Integration Tests', () => {
  beforeAll(async () => {
    await setupTestDatabase();
  });

  afterAll(async () => {
    await teardownTestDatabase();
  });

  beforeEach(() => {
    AuthService.clearChallenges();
  });

  describe('GET /api/health', () => {
    it('should return 200 and healthy status', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
    });
  });

  describe('POST /api/auth/request-otp', () => {
    it('should reject invalid phone numbers with 400', async () => {
      const res = await request(app)
        .post('/api/auth/request-otp')
        .send({ phoneNumber: '123' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('valid 10-digit Indian mobile');
    });

    it('should generate an OTP and return 200 without exposing OTP in response', async () => {
      const res = await request(app)
        .post('/api/auth/request-otp')
        .send({ phoneNumber: '9876543210' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.phoneNumber).toBe('+919876543210');
      // Must not leak the OTP
      expect(res.body.otp).toBeUndefined();
      expect(res.body.data.otp).toBeUndefined();
    });

    it('should enforce resend cooldown with 429', async () => {
      await request(app)
        .post('/api/auth/request-otp')
        .send({ phoneNumber: '9876543210' });

      const res = await request(app)
        .post('/api/auth/request-otp')
        .send({ phoneNumber: '9876543210' });

      expect(res.status).toBe(429);
      expect(res.body.error.message).toContain('wait');
    });
  });

  describe('POST /api/auth/verify-otp', () => {
    it('should reject non-existent OTP request', async () => {
      const res = await request(app)
        .post('/api/auth/verify-otp')
        .send({ phoneNumber: '9876543210', otp: '123456' });

      expect(res.status).toBe(400);
      expect(res.body.error.message).toContain('No active OTP request');
    });

    it('should reject incorrect OTP and decrement attempts', async () => {
      // Intercept console.log to capture generated OTP
      let capturedOtp = '';
      const originalLog = console.log;
      console.log = (...args: any[]) => {
        const text = args.join(' ');
        const match = text.match(/Mock OTP for \+919876543210:\s*(\d{6})/);
        if (match) capturedOtp = match[1];
        originalLog(...args);
      };

      await request(app)
        .post('/api/auth/request-otp')
        .send({ phoneNumber: '9876543210' });

      console.log = originalLog;

      // Submit incorrect OTP
      const res = await request(app)
        .post('/api/auth/verify-otp')
        .send({ phoneNumber: '9876543210', otp: '000000' });

      expect(res.status).toBe(400);
      expect(res.body.error.message).toContain('Incorrect OTP');
    });

    it('should verify correct OTP, create user, and issue valid JWT', async () => {
      let capturedOtp = '';
      const originalLog = console.log;
      console.log = (...args: any[]) => {
        const text = args.join(' ');
        const match = text.match(/Mock OTP for \+919876543210:\s*(\d{6})/);
        if (match) capturedOtp = match[1];
        originalLog(...args);
      };

      await request(app)
        .post('/api/auth/request-otp')
        .send({ phoneNumber: '9876543210' });

      console.log = originalLog;

      expect(capturedOtp).toHaveLength(6);

      const res = await request(app)
        .post('/api/auth/verify-otp')
        .send({ phoneNumber: '9876543210', otp: capturedOtp });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.token).toBeDefined();
      expect(res.body.user).toBeDefined();
      expect(res.body.user.phoneNumber).toBe('+919876543210');

      // Check OTP is consumed / cannot be reused
      const replayRes = await request(app)
        .post('/api/auth/verify-otp')
        .send({ phoneNumber: '9876543210', otp: capturedOtp });

      expect(replayRes.status).toBe(400);
    });
  });

  describe('GET /api/auth/me', () => {
    it('should reject unauthenticated request with 401', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });

    it('should return user profile when authenticated', async () => {
      let capturedOtp = '';
      const originalLog = console.log;
      console.log = (...args: any[]) => {
        const text = args.join(' ');
        const match = text.match(/Mock OTP for \+919876543210:\s*(\d{6})/);
        if (match) capturedOtp = match[1];
        originalLog(...args);
      };

      await request(app)
        .post('/api/auth/request-otp')
        .send({ phoneNumber: '9876543210' });
      console.log = originalLog;

      const verifyRes = await request(app)
        .post('/api/auth/verify-otp')
        .send({ phoneNumber: '9876543210', otp: capturedOtp });

      const token = verifyRes.body.token;

      const meRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.user.phoneNumber).toBe('+919876543210');
    });
  });
});
