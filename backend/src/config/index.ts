import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config();

export interface AppConfig {
  port: number;
  nodeEnv: string;
  databaseUrl: string;
  dbHost?: string;
  dbPort?: number;
  dbName?: string;
  dbUser?: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  mockOtpExpiryMinutes: number;
  mockOtpResendCooldownSeconds: number;
  mockOtpMaxAttempts: number;
  uploadDir: string;
}

const requiredEnvVars = ['JWT_SECRET'];
const placeholderSecrets = [
  'YOUR_SECURE_RANDOM_JWT_SECRET_KEY_HERE',
  'super_secret_jwt_key_miniledger_change_in_production_99887766',
  'dev_secret_jwt_key_miniledger_super_secure_random_key_123456789',
  'change_me',
  'secret',
  'your_secret'
];

// Validate critical variables in production
if (process.env.NODE_ENV === 'production') {
  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      throw new Error(`CRITICAL CONFIG ERROR: Missing required environment variable ${envVar}`);
    }
  }

  const currentSecret = process.env.JWT_SECRET || '';
  if (placeholderSecrets.includes(currentSecret) || currentSecret.length < 32) {
    throw new Error(
      'CRITICAL CONFIG ERROR: In production, JWT_SECRET must be set to a secure, non-placeholder secret key with at least 32 characters.'
    );
  }
}

function resolveDatabaseUrl(): string {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  const user = process.env.DB_USER || 'postgres';
  const password = process.env.DB_PASSWORD ? encodeURIComponent(process.env.DB_PASSWORD) : 'postgres';
  const host = process.env.DB_HOST || 'localhost';
  const port = process.env.DB_PORT || '5432';
  const name = process.env.DB_NAME || 'miniledger';
  return `postgresql://${user}:${password}@${host}:${port}/${name}`;
}

export function getSanitizedDatabaseTarget(): string {
  const url = resolveDatabaseUrl();
  try {
    const parsed = new URL(url);
    const host = parsed.hostname || 'localhost';
    const port = parsed.port || '5432';
    const db = parsed.pathname ? parsed.pathname.replace(/^\//, '') : 'miniledger';
    const user = parsed.username || 'postgres';
    return `postgresql://${user}:****@${host}:${port}/${db}`;
  } catch {
    return 'postgresql://configured-target';
  }
}

export const config: AppConfig = {
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: resolveDatabaseUrl(),
  dbHost: process.env.DB_HOST,
  dbPort: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : undefined,
  dbName: process.env.DB_NAME,
  dbUser: process.env.DB_USER,
  jwtSecret: process.env.JWT_SECRET || 'dev_secret_jwt_key_miniledger_super_secure_random_key_123456789',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  mockOtpExpiryMinutes: parseInt(process.env.MOCK_OTP_EXPIRY_MINUTES || '5', 10),
  mockOtpResendCooldownSeconds: parseInt(process.env.MOCK_OTP_RESEND_COOLDOWN_SECONDS || '30', 10),
  mockOtpMaxAttempts: parseInt(process.env.MOCK_OTP_MAX_ATTEMPTS || '3', 10),
  uploadDir: path.resolve(__dirname, '../../uploads')
};

