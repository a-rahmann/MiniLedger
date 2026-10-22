import crypto from 'crypto';
import { config } from '../config';

/**
 * Generate a cryptographically secure 6-digit OTP
 */
export function generateOtp(): string {
  // crypto.randomInt is cryptographically secure
  const otpNumber = crypto.randomInt(100000, 1000000);
  return otpNumber.toString();
}

/**
 * Hash an OTP using HMAC-SHA256 with the server's secret
 */
export function hashOtp(otp: string): string {
  return crypto
    .createHmac('sha256', config.jwtSecret)
    .update(otp)
    .digest('hex');
}

/**
 * Constant-time comparison of OTP hashes to prevent timing attacks
 */
export function verifyOtpHash(candidateOtp: string, storedHash: string): boolean {
  const candidateHash = hashOtp(candidateOtp);
  const hashBuffer = Buffer.from(storedHash, 'hex');
  const candidateBuffer = Buffer.from(candidateHash, 'hex');

  if (hashBuffer.length !== candidateBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(hashBuffer, candidateBuffer);
}
