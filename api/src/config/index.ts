const REQUIRED_VARS = [
  'POSTGRES_HOST', 'POSTGRES_PORT', 'POSTGRES_USER', 'POSTGRES_PASSWORD', 'POSTGRES_DB',
  'REDIS_HOST', 'REDIS_PORT',
  'MINIO_ENDPOINT', 'MINIO_PORT', 'MINIO_ACCESS_KEY', 'MINIO_SECRET_KEY', 'MINIO_BUCKET',
  'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'JWT_ACCESS_EXPIRE', 'JWT_REFRESH_EXPIRE',
  'DIGITIZER_URL',
  'NODE_ENV', 'PORT', 'FRONTEND_URL', 'COOKIE_DOMAIN',
] as const;

export interface Config {
  postgres: {
    host: string;
    port: number;
    user: string;
    password: string;
    database: string;
    url: string;
  };
  redis: {
    host: string;
    port: number;
    url: string;
  };
  minio: {
    endpoint: string;
    port: number;
    useSSL: boolean;
    accessKey: string;
    secretKey: string;
    bucket: string;
  };
  jwt: {
    accessSecret: string;
    refreshSecret: string;
    accessExpire: string;
    refreshExpire: string;
  };
  stripe: {
    secretKey: string;
    webhookSecret: string;
    starterPriceId: string;
    proPriceId: string;
    enterprisePriceId: string;
  };
  digitizerUrl: string;
  smtp: {
    host: string;
    port: number;
    user: string;
    pass: string;
    from: string;
  };
  nodeEnv: string;
  port: number;
  frontendUrl: string;
  cookieDomain: string;
  isDev: boolean;
  isProd: boolean;
}

function getEnv(key: string, defaultValue?: string): string {
  const value = process.env[key] ?? defaultValue;
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function parseIntEnv(key: string, defaultValue?: number): number {
  const raw = process.env[key];
  if (raw === undefined) {
    if (defaultValue !== undefined) return defaultValue;
    throw new Error(`Missing required environment variable: ${key}`);
  }
  const parsed = parseInt(raw, 10);
  if (isNaN(parsed)) throw new Error(`Invalid integer for ${key}: ${raw}`);
  return parsed;
}

function parseBoolEnv(key: string, defaultValue?: boolean): boolean {
  const raw = process.env[key];
  if (raw === undefined) {
    if (defaultValue !== undefined) return defaultValue;
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return raw.toLowerCase() === 'true' || raw === '1';
}

function validate(): void {
  const missing: string[] = [];
  for (const key of REQUIRED_VARS) {
    if (process.env[key] === undefined || process.env[key] === '') {
      missing.push(key);
    }
  }
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables:\n  - ${missing.join('\n  - ')}\n` +
      'Please copy .env.example to .env and fill in the required values.'
    );
  }
}

const INSECURE_JWT_DEFAULTS = new Set([
  'change-this-secret',
  'change-this-refresh-secret',
  'secret',
  'jwt-secret',
  'access-secret',
  'refresh-secret',
]);

function validateJwtSecrets(): void {
  const nodeEnv = getEnv('NODE_ENV', 'development');
  const accessSecret = getEnv('JWT_ACCESS_SECRET');
  const refreshSecret = getEnv('JWT_REFRESH_SECRET');

  const issues: string[] = [];

  if (accessSecret.length < 32) {
    issues.push(`JWT_ACCESS_SECRET is too short (${accessSecret.length} chars, minimum 32)`);
  }
  if (refreshSecret.length < 32) {
    issues.push(`JWT_REFRESH_SECRET is too short (${refreshSecret.length} chars, minimum 32)`);
  }
  if (INSECURE_JWT_DEFAULTS.has(accessSecret)) {
    issues.push('JWT_ACCESS_SECRET is using a known insecure default value');
  }
  if (INSECURE_JWT_DEFAULTS.has(refreshSecret)) {
    issues.push('JWT_REFRESH_SECRET is using a known insecure default value');
  }
  if (accessSecret === refreshSecret) {
    issues.push('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must not be identical');
  }

  if (issues.length > 0) {
    const message =
      `JWT secret validation failed:\n  - ${issues.join('\n  - ')}\n` +
      'Generate secure secrets with: node -e "console.log(require(\'crypto\').randomBytes(64).toString(\'hex\'))"';

    if (nodeEnv === 'production') {
      throw new Error(message);
    } else {
      // eslint-disable-next-line no-console
      console.warn(`⚠️  WARNING: ${message}\n  This WILL be a fatal error in production.\n`);
    }
  }
}

function buildConfig(): Config {
  const nodeEnv = getEnv('NODE_ENV', 'development');

  return Object.freeze({
    postgres: {
      host: getEnv('POSTGRES_HOST'),
      port: parseIntEnv('POSTGRES_PORT', 5432),
      user: getEnv('POSTGRES_USER'),
      password: getEnv('POSTGRES_PASSWORD'),
      database: getEnv('POSTGRES_DB'),
      url: getEnv('DATABASE_URL'),
    },
    redis: {
      host: getEnv('REDIS_HOST'),
      port: parseIntEnv('REDIS_PORT', 6379),
      url: getEnv('REDIS_URL'),
    },
    minio: {
      endpoint: getEnv('MINIO_ENDPOINT'),
      port: parseIntEnv('MINIO_PORT', 9000),
      useSSL: parseBoolEnv('MINIO_USE_SSL', false),
      accessKey: getEnv('MINIO_ACCESS_KEY'),
      secretKey: getEnv('MINIO_SECRET_KEY'),
      bucket: getEnv('MINIO_BUCKET'),
    },
    jwt: {
      accessSecret: getEnv('JWT_ACCESS_SECRET'),
      refreshSecret: getEnv('JWT_REFRESH_SECRET'),
      accessExpire: getEnv('JWT_ACCESS_EXPIRE', '15m'),
      refreshExpire: getEnv('JWT_REFRESH_EXPIRE', '30d'),
    },
    stripe: {
      secretKey: process.env['STRIPE_SECRET_KEY'] ?? '',
      webhookSecret: process.env['STRIPE_WEBHOOK_SECRET'] ?? '',
      starterPriceId: process.env['STRIPE_STARTER_PRICE_ID'] ?? '',
      proPriceId: process.env['STRIPE_PRO_PRICE_ID'] ?? '',
      enterprisePriceId: process.env['STRIPE_ENTERPRISE_PRICE_ID'] ?? '',
    },
    digitizerUrl: getEnv('DIGITIZER_URL'),
    smtp: {
      host: process.env['SMTP_HOST'] ?? '',
      port: parseIntEnv('SMTP_PORT', 587),
      user: process.env['SMTP_USER'] ?? '',
      pass: process.env['SMTP_PASS'] ?? '',
      from: process.env['SMTP_FROM'] ?? 'noreply@embroidery.ai',
    },
    nodeEnv,
    port: parseIntEnv('PORT', 4000),
    frontendUrl: getEnv('FRONTEND_URL'),
    cookieDomain: getEnv('COOKIE_DOMAIN'),
    isDev: nodeEnv === 'development',
    isProd: nodeEnv === 'production',
  });
}

validate();
validateJwtSecrets();
export const config = buildConfig();
