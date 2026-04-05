import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required environment variable: ${key}`);
  return value;
}

function optionalEnv(key: string, defaultValue: string): string {
  return process.env[key] ?? defaultValue;
}

export const env = {
  NODE_ENV: optionalEnv('NODE_ENV', 'development'),
  PORT: parseInt(optionalEnv('PORT', '5000'), 10),
  API_PREFIX: optionalEnv('API_PREFIX', '/api/v1'),

  MONGODB_URI: requireEnv('MONGODB_URI'),

  REDIS_HOST: optionalEnv('REDIS_HOST', 'localhost'),
  REDIS_PORT: parseInt(optionalEnv('REDIS_PORT', '6379'), 10),
  REDIS_PASSWORD: optionalEnv('REDIS_PASSWORD', ''),

  JWT_ACCESS_SECRET: requireEnv('JWT_ACCESS_SECRET'),
  JWT_REFRESH_SECRET: requireEnv('JWT_REFRESH_SECRET'),
  JWT_ACCESS_EXPIRES_IN: optionalEnv('JWT_ACCESS_EXPIRES_IN', '15m'),
  JWT_REFRESH_EXPIRES_IN: optionalEnv('JWT_REFRESH_EXPIRES_IN', '7d'),

  CORS_ORIGINS: optionalEnv('CORS_ORIGINS', 'http://localhost:5173').split(','),

  STORAGE_DRIVER: optionalEnv('STORAGE_DRIVER', 'local') as 'local' | 's3',
  UPLOADS_DIR: optionalEnv('UPLOADS_DIR', './uploads'),
  MAX_FILE_SIZE_MB: parseInt(optionalEnv('MAX_FILE_SIZE_MB', '500'), 10),

  AWS_ACCESS_KEY_ID: optionalEnv('AWS_ACCESS_KEY_ID', ''),
  AWS_SECRET_ACCESS_KEY: optionalEnv('AWS_SECRET_ACCESS_KEY', ''),
  AWS_REGION: optionalEnv('AWS_REGION', 'us-east-1'),
  AWS_S3_BUCKET: optionalEnv('AWS_S3_BUCKET', ''),

  FFMPEG_PATH: optionalEnv('FFMPEG_PATH', ''),
  FFPROBE_PATH: optionalEnv('FFPROBE_PATH', ''),

  RATE_LIMIT_WINDOW_MS: parseInt(optionalEnv('RATE_LIMIT_WINDOW_MS', '900000'), 10),
  RATE_LIMIT_MAX_REQUESTS: parseInt(optionalEnv('RATE_LIMIT_MAX_REQUESTS', '100'), 10),
  RATE_LIMIT_UPLOAD_MAX: parseInt(optionalEnv('RATE_LIMIT_UPLOAD_MAX', '10'), 10),

  LOG_LEVEL: optionalEnv('LOG_LEVEL', 'info'),
  LOG_DIR: optionalEnv('LOG_DIR', './logs'),

  get IS_PRODUCTION(): boolean {
    return this.NODE_ENV === 'production';
  },
  get IS_DEVELOPMENT(): boolean {
    return this.NODE_ENV === 'development';
  },
} as const;
