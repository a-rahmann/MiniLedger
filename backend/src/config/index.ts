import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config();

export interface AppConfig {
  port: number;
  nodeEnv: string;
  databaseUrl: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  mockOtpExpiryMinutes: number;
  mockOtpResendCooldownSeconds: number;
  mockOtpMaxAttempts: number;
  uploadDir: string;
}

const requiredEnvVars = ['JWT_SECRET'];

// Validate critical variables in production
if (process.env.NODE_ENV === 'production') {
  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      throw new Error(`CRITICAL CONFIG ERROR: Missing required environment variable ${envVar}`);
    }
  }
}

export const config: AppConfig = {
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/miniledger',
  jwtSecret: process.env.JWT_SECRET || 'dev_secret_jwt_key_miniledger_super_secure_random_key_123456789',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  mockOtpExpiryMinutes: parseInt(process.env.MOCK_OTP_EXPIRY_MINUTES || '5', 10),
  mockOtpResendCooldownSeconds: parseInt(process.env.MOCK_OTP_RESEND_COOLDOWN_SECONDS || '30', 10),
  mockOtpMaxAttempts: parseInt(process.env.MOCK_OTP_MAX_ATTEMPTS || '3', 10),
  uploadDir: path.resolve(__dirname, '../../uploads')
};
