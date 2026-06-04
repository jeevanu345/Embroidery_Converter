import type { Request, Response, NextFunction } from 'express';
import { logger } from '@/utils/logger';
import { config } from '@/config';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode: number, code: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.name = this.constructor.name;
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = 'Resource not found') {
    super(message, 404, 'NOT_FOUND');
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden') {
    super(message, 403, 'FORBIDDEN');
  }
}

export class ConflictError extends AppError {
  constructor(message: string = 'Resource already exists') {
    super(message, 409, 'CONFLICT');
  }
}

export class QuotaExceededError extends AppError {
  constructor(message: string = 'Monthly job quota exceeded') {
    super(message, 429, 'QUOTA_EXCEEDED');
  }
}

export class ValidationError extends AppError {
  constructor(message: string = 'Validation failed') {
    super(message, 400, 'VALIDATION_ERROR');
  }
}

export class RateLimitError extends AppError {
  constructor(message: string = 'Too many requests') {
    super(message, 429, 'RATE_LIMITED');
  }
}

export function globalErrorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    logger.warn({ err, code: err.code }, 'Application error');
    res.status(err.statusCode).json({
      success: false,
      data: null,
      error: { code: err.code, message: err.message },
    });
    return;
  }

  // Multer file size error
  if (err.message?.includes('File too large')) {
    res.status(413).json({
      success: false,
      data: null,
      error: { code: 'FILE_TOO_LARGE', message: 'File exceeds the maximum allowed size of 15MB' },
    });
    return;
  }

  // Multer file type error
  if (err.message?.includes('Invalid file type')) {
    res.status(400).json({
      success: false,
      data: null,
      error: { code: 'INVALID_FILE_TYPE', message: err.message },
    });
    return;
  }

  // Unknown error
  logger.error({ err }, 'Unhandled error');
  const message = config.isProd
    ? 'Internal server error'
    : err.message || 'Internal server error';

  res.status(500).json({
    success: false,
    data: null,
    error: { code: 'INTERNAL_ERROR', message },
  });
}
