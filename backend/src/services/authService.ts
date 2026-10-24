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
  public async requestOtp(rawPhone: string): Promise<{ normalizedPhone: string; message: string; otp: string }> {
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
      message: 'OTP sent successfully. Check the server terminal for the mock OTP.',
      otp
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

    // Retrieve or create user
    let userRes = await query(
      'SELECT id, phone_number, name, email, profile_photo, created_at FROM users WHERE phone_number = $1',
      [normalizedPhone]
    );

    if (userRes.rows.length === 0) {
      try {
        userRes = await query(
          `INSERT INTO users (phone_number) 
           VALUES ($1)
           RETURNING id, phone_number, name, email, profile_photo, created_at`,
          [normalizedPhone]
        );
      } catch (insertError: any) {
        // If the sequence collided with an existing primary key ID (e.g. pg-mem sequence desync)
        if (insertError.message?.includes('users_pkey') || insertError.message?.includes('duplicate key')) {
          const maxRes = await query('SELECT COALESCE(MAX(id), 0) + 1 AS next_id FROM users');
          const nextId = Number(maxRes.rows[0]?.next_id || 1);
          userRes = await query(
            `INSERT INTO users (id, phone_number)
             VALUES ($1, $2)
             RETURNING id, phone_number, name, email, profile_photo, created_at`,
            [nextId, normalizedPhone]
          );
        } else {
          throw insertError;
        }
      }
    }

    const dbUser = userRes.rows[0];
    const user: AuthUser = {
      id: dbUser.id,
      phoneNumber: dbUser.phone_number,
      name: dbUser.name || null,
      email: dbUser.email || null,
      profilePhoto: dbUser.profile_photo || null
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
      'SELECT id, phone_number, name, email, profile_photo, created_at FROM users WHERE id = $1',
      [userId]
    );

    if (res.rows.length === 0) {
      const error = new Error('User not found.');
      (error as any).statusCode = 404;
      throw error;
    }

    return {
      id: res.rows[0].id,
      phoneNumber: res.rows[0].phone_number,
      name: res.rows[0].name || null,
      email: res.rows[0].email || null,
      profilePhoto: res.rows[0].profile_photo || null
    };
  }

  /**
   * Update user profile details (display name, email, profile photo)
   */
  public async updateProfile(
    userId: number,
    data: { name?: string | null; email?: string | null; profilePhoto?: string | null }
  ): Promise<AuthUser> {
    const res = await query(
      `UPDATE users
       SET name = CASE WHEN $1::text IS NOT NULL THEN $1::text ELSE name END,
           email = CASE WHEN $2::text IS NOT NULL THEN $2::text ELSE email END,
           profile_photo = CASE WHEN $3::text IS NOT NULL THEN (CASE WHEN $3::text = '__REMOVE__' THEN NULL ELSE $3::text END) ELSE profile_photo END
       WHERE id = $4
       RETURNING id, phone_number, name, email, profile_photo`,
      [
        data.name !== undefined ? (data.name ? data.name.trim() : null) : null,
        data.email !== undefined ? (data.email ? data.email.trim() : null) : null,
        data.profilePhoto !== undefined ? (data.profilePhoto === null ? '__REMOVE__' : data.profilePhoto.trim()) : null,
        userId
      ]
    );

    if (res.rows.length === 0) {
      const error = new Error('User not found.');
      (error as any).statusCode = 404;
      throw error;
    }

    const row = res.rows[0];
    return {
      id: row.id,
      phoneNumber: row.phone_number,
      name: row.name || null,
      email: row.email || null,
      profilePhoto: row.profile_photo || null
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
