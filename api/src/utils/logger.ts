import pino from 'pino';
import pinoHttp from 'pino-http';
import { config } from '@/config';

const level = config.isDev ? 'debug' : 'info';

export const logger = pino({
  level,
  transport: config.isDev
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:HH:MM:ss.l',
          ignore: 'pid,hostname',
        },
      }
    : undefined,
  formatters: {
    level(label) {
      return { level: label };
    },
  },
  redact: config.isProd ? ['req.headers.authorization', 'req.headers.cookie'] : [],
});

export const httpLogger = pinoHttp({
  logger,
  autoLogging: config.isProd ? { ignore: (req) => req.url === '/health' } : false,
  customLogLevel(req, res, err) {
    if (res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
  customSuccessMessage(req, res) {
    return `${req.method} ${req.url} ${res.statusCode}`;
  },
  customErrorMessage(req, res) {
    return `${req.method} ${req.url} ${res.statusCode}`;
  },
});

export function childLogger(module: string): pino.Logger {
  return logger.child({ module });
}
