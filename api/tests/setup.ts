import { beforeAll, afterAll, vi } from 'vitest';

// Mock config to avoid needing real env vars
vi.mock('@/config', () => ({
  config: {
    postgres: {
      host: 'localhost',
      port: 5432,
      user: 'test',
      password: 'test',
      database: 'embroidery_test',
      url: 'postgresql://test:test@localhost:5432/embroidery_test',
    },
    redis: {
      host: 'localhost',
      port: 6379,
      url: 'redis://localhost:6379',
    },
    minio: {
      endpoint: 'localhost',
      port: 9000,
      useSSL: false,
      accessKey: 'minioadmin',
      secretKey: 'minioadmin',
      bucket: 'embroidery-test',
    },
    jwt: {
      accessSecret: 'test-access-secret-key-for-testing',
      refreshSecret: 'test-refresh-secret-key-for-testing',
      accessExpire: '15m',
      refreshExpire: '30d',
    },
    stripe: {
      secretKey: 'sk_test_mock',
      webhookSecret: 'whsec_mock',
      starterPriceId: 'price_starter',
      proPriceId: 'price_pro',
      enterprisePriceId: 'price_enterprise',
    },
    digitizerUrl: 'http://localhost:8001',
    smtp: {
      host: 'localhost',
      port: 587,
      user: '',
      pass: '',
      from: 'test@embroidery.ai',
    },
    nodeEnv: 'test',
    port: 4001,
    frontendUrl: 'http://localhost:3000',
    cookieDomain: 'localhost',
    isDev: true,
    isProd: false,
  },
}));

// Mock logger to suppress noise during tests
vi.mock('@/utils/logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    fatal: vi.fn(),
    child: vi.fn(() => ({
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
      debug: vi.fn(),
      fatal: vi.fn(),
    })),
  },
  httpLogger: vi.fn((_req: unknown, _res: unknown, next: () => void) => next()),
}));

// Mock Redis (ioredis)
vi.mock('ioredis', () => {
  const store = new Map<string, string>();
  const eventHandlers: Record<string, Array<(...args: unknown[]) => void>> = {};

  class MockRedis {
    constructor() {}

    get(key: string): Promise<string | null> {
      return Promise.resolve(store.get(key) ?? null);
    }

    set(key: string, value: string, ...args: string[]): Promise<'OK'> {
      // Handle EX flag
      store.set(key, value);
      return Promise.resolve('OK');
    }

    del(key: string): Promise<number> {
      const existed = store.has(key);
      store.delete(key);
      return Promise.resolve(existed ? 1 : 0);
    }

    subscribe(channel: string): Promise<void> {
      return Promise.resolve();
    }

    unsubscribe(channel: string): Promise<void> {
      return Promise.resolve();
    }

    on(event: string, handler: (...args: unknown[]) => void): this {
      if (!eventHandlers[event]) eventHandlers[event] = [];
      eventHandlers[event]!.push(handler);
      return this;
    }

    removeListener(event: string, handler: (...args: unknown[]) => void): this {
      if (eventHandlers[event]) {
        eventHandlers[event] = eventHandlers[event]!.filter((h) => h !== handler);
      }
      return this;
    }
  }

  return {
    default: MockRedis,
    __esModule: true,
  };
});

// Mock BullMQ
vi.mock('bullmq', () => ({
  Queue: vi.fn().mockImplementation(() => ({
    add: vi.fn().mockResolvedValue({ id: 'mock-bull-job-id' }),
    close: vi.fn().mockResolvedValue(undefined),
  })),
  Worker: vi.fn().mockImplementation(() => ({
    on: vi.fn(),
    close: vi.fn().mockResolvedValue(undefined),
  })),
  QueueEvents: vi.fn().mockImplementation(() => ({
    on: vi.fn(),
    close: vi.fn().mockResolvedValue(undefined),
  })),
}));

// Mock MinIO storage service
vi.mock('@/services/storage', () => {
  const files = new Map<string, Buffer>();

  return {
    storage: {
      initialize: vi.fn().mockResolvedValue(undefined),
      uploadFile: vi.fn().mockImplementation(async (key: string, buffer: Buffer) => {
        files.set(key, buffer);
      }),
      downloadFile: vi.fn().mockImplementation(async (key: string) => {
        return files.get(key) ?? Buffer.from([]);
      }),
      deleteFile: vi.fn().mockImplementation(async (key: string) => {
        files.delete(key);
      }),
      getPresignedUrl: vi.fn().mockImplementation(async (key: string) => {
        return `https://minio.example.com/presigned/${key}?token=mock`;
      }),
      _clear: () => files.clear(),
    },
  };
});

// Mock digitizer client
vi.mock('@/services/digitizerClient', () => ({
  callDigitizer: vi.fn().mockResolvedValue({
    dstBase64: Buffer.from('mock-dst-data').toString('base64'),
    previewBase64: Buffer.from('mock-preview-data').toString('base64'),
    stitchCount: 100,
    threadColors: [{ hex: '#000000', name: 'Black', pixelPercentage: 100 }],
    estimatedSewTimeMinutes: 1.5,
    processingTimeMs: 5000,
  }),
}));

// Mock Stripe
vi.mock('stripe', () => {
  return {
    default: vi.fn().mockImplementation(() => ({
      customers: {
        create: vi.fn().mockResolvedValue({ id: 'cus_mock' }),
      },
      checkout: {
        sessions: {
          create: vi.fn().mockResolvedValue({ url: 'https://checkout.stripe.com/mock' }),
        },
      },
      billingPortal: {
        sessions: {
          create: vi.fn().mockResolvedValue({ url: 'https://billing.stripe.com/mock' }),
        },
      },
      webhooks: {
        constructEvent: vi.fn().mockReturnValue({
          id: 'evt_mock',
          type: 'checkout.session.completed',
          data: {
            object: {
              metadata: { userId: 'mock-user-id', tier: 'starter' },
              customer: 'cus_mock',
              items: { data: [{ price: { id: 'price_starter' } }] },
            },
          },
        }),
      },
    })),
    __esModule: true,
  };
});

beforeAll(() => {
  process.env['NODE_ENV'] = 'test';
});

afterAll(() => {
  vi.clearAllMocks();
});
