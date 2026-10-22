import jwt from 'jsonwebtoken';
import { config } from '../config';
import { query } from '../db';
import { generateOtp, hashOtp, verifyOtpHash } from '../utils/otp';
import { validateAndNormalizePhone } from '../utils/phone';
import { AuthUser, JwtUserPayload } from '../types';

interface OtpChallenge {
  phoneNumber: string;
  otpHash: string;
  expiresAt: number;
  attempts: number;
  createdAt: number;
}

// In-memory OTP storage with automatic periodic cleanup
const otpChallenges = new Map<string, OtpChallenge>();

// Clean up expired OTP challenges every 2 minutes
setInterval(() => {
  const now = Date.now();
  for (const [phone, challenge] of otpChallenges.entries()) {
    if (challenge.expiresAt < now) {
      otpChallenges.delete(phone);
    }
  }
}, 120000).unref();

export class AuthService {
  /**
   * Request a mock OTP for a phone number
   */
  public async requestOtp(rawPhone: string): Promise<{ normalizedPhone: string; message: string }> {
    const phoneResult = validateAndNormalizePhone(rawPhone);
    if (!phoneResult.isValid || !phoneResult.normalized) {
      const error = new Error(phoneResult.error || 'Invalid phone number');
      (error as any).statusCode = 400;
      throw error;
    }

    const normalizedPhone = phoneResult.normalized;
    const now = Date.now();
    const existing = otpChallenges.get(normalizedPhone);

    // Enforce resend cooldown
    if (existing) {
      const elapsedSeconds = Math.floor((now - existing.createdAt) / 1000);
      if (elapsedSeconds < config.mockOtpResendCooldownSeconds) {
        const remaining = config.mockOtpResendCooldownSeconds - elapsedSeconds;
        const error = new Error(`Please wait ${remaining} seconds before requesting a new OTP.`);
        (error as any).statusCode = 429;
        throw error;
      }
    }

    // Generate fresh cryptographically random 6-digit OTP
    const otp = generateOtp();
    const otpHash = hashOtp(otp);
    const expiresAt = now + config.mockOtpExpiryMinutes * 60 * 1000;

    otpChallenges.set(normalizedPhone, {
      phoneNumber: normalizedPhone,
      otpHash,
      expiresAt,
      attempts: 0,
      createdAt: now
    });

    // Output mock OTP to server terminal for assessment / development inspection
    console.log('\n======================================================');
    console.log(`[AUTH] 📱 Mock OTP for ${normalizedPhone}: ${otp}`);
    console.log(`[AUTH] ⏳ Valid for ${config.mockOtpExpiryMinutes} minutes. Assessment development mode.`);
    console.log('======================================================\n');

    return {
      normalizedPhone,
      message: 'OTP sent successfully. Check the server terminal for the mock OTP.'
    };
  }

  /**
   * Verify an OTP and authenticate or register the user
   */
  public async verifyOtp(rawPhone: string, candidateOtp: string): Promise<{ token: string; user: AuthUser }> {
    const phoneResult = validateAndNormalizePhone(rawPhone);
    if (!phoneResult.isValid || !phoneResult.normalized) {
      const error = new Error(phoneResult.error || 'Invalid phone number');
      (error as any).statusCode = 400;
      throw error;
    }

    if (!candidateOtp || typeof candidateOtp !== 'string' || candidateOtp.trim().length !== 6) {
      const error = new Error('OTP must be a 6-digit number.');
      (error as any).statusCode = 400;
      throw error;
    }

    const normalizedPhone = phoneResult.normalized;
    const cleanOtp = candidateOtp.trim();
    const challenge = otpChallenges.get(normalizedPhone);

    if (!challenge) {
      const error = new Error('No active OTP request found for this number. Please request a new OTP.');
      (error as any).statusCode = 400;
      throw error;
    }

    // Check expiry
    if (Date.now() > challenge.expiresAt) {
      otpChallenges.delete(normalizedPhone);
      const error = new Error('OTP has expired. Please request a new OTP.');
      (error as any).statusCode = 400;
      throw error;
    }

    // Check max attempts
    if (challenge.attempts >= config.mockOtpMaxAttempts) {
      otpChallenges.delete(normalizedPhone);
      const error = new Error('Maximum verification attempts exceeded. Please request a new OTP.');
      (error as any).statusCode = 400;
      throw error;
    }

    // Verify OTP using secure constant-time hash comparison
    const isMatch = verifyOtpHash(cleanOtp, challenge.otpHash);

    if (!isMatch) {
      challenge.attempts += 1;
      const remainingAttempts = config.mockOtpMaxAttempts - challenge.attempts;

      if (remainingAttempts <= 0) {
        otpChallenges.delete(normalizedPhone);
        const error = new Error('Incorrect OTP. Maximum attempts reached. Please request a new OTP.');
        (error as any).statusCode = 400;
        throw error;
      }

      const error = new Error(`Incorrect OTP. ${remainingAttempts} attempt(s) remaining.`);
      (error as any).statusCode = 400;
      throw error;
    }

    // Invalidate OTP immediately to prevent replay attacks
    otpChallenges.delete(normalizedPhone);

    // Retrieve or create user in PostgreSQL
    const userRes = await query(
      `INSERT INTO users (phone_number) 
       VALUES ($1)
       ON CONFLICT (phone_number) DO UPDATE SET phone_number = EXCLUDED.phone_number
       RETURNING id, phone_number, created_at`,
      [normalizedPhone]
    );

    const dbUser = userRes.rows[0];
    const user: AuthUser = {
      id: dbUser.id,
      phoneNumber: dbUser.phone_number
    };

    // Issue signed JWT
    const payload: JwtUserPayload = {
      userId: user.id,
      phoneNumber: user.phoneNumber
    };

    const token = jwt.sign(payload, config.jwtSecret, {
      expiresIn: config.jwtExpiresIn as any
    });

    return { token, user };
  }

  /**
   * Get user profile by ID
   */
  public async getUserById(userId: number): Promise<AuthUser> {
    const res = await query(
      'SELECT id, phone_number, created_at FROM users WHERE id = $1',
      [userId]
    );

    if (res.rows.length === 0) {
      const error = new Error('User not found.');
      (error as any).statusCode = 404;
      throw error;
    }

    return {
      id: res.rows[0].id,
      phoneNumber: res.rows[0].phone_number
    };
  }

  /**
   * For automated testing: reset in-memory challenges
   */
  public static clearChallenges(): void {
    otpChallenges.clear();
  }
}

export const authService = new AuthService();
