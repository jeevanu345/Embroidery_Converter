import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '@/config';
import { UnauthorizedError } from '@/middleware/errorHandler';
import { logger } from '@/utils/logger';

interface JwtPayload {
  id: string;
  email: string;
  subscriptionTier: string;
  type: 'access' | 'refresh';
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new UnauthorizedError('No authentication token provided');
    }

    const payload = jwt.verify(token, config.jwt.accessSecret) as JwtPayload;

    if (payload.type !== 'access') {
      throw new UnauthorizedError('Invalid token type');
    }

    req.user = {
      id: payload.id,
      email: payload.email,
      subscriptionTier: payload.subscriptionTier as 'free' | 'starter' | 'pro' | 'enterprise',
    };

    next();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      next(err);
      return;
    }
    if (err instanceof jwt.JsonWebTokenError) {
      next(new UnauthorizedError('Invalid or expired token'));
      return;
    }
    if (err instanceof jwt.TokenExpiredError) {
      next(new UnauthorizedError('Token has expired'));
      return;
    }
    next(err);
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  try {
    const token = extractToken(req);
    if (!token) {
      next();
      return;
    }

    const payload = jwt.verify(token, config.jwt.accessSecret) as JwtPayload;

    if (payload.type === 'access') {
      req.user = {
        id: payload.id,
        email: payload.email,
        subscriptionTier: payload.subscriptionTier as 'free' | 'starter' | 'pro' | 'enterprise',
      };
    }
  } catch {
    // Silently ignore invalid tokens for optional auth
  }
  next();
}

function extractToken(req: Request): string | null {
  // Check Authorization header first
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }

  // Check cookie
  const token = req.cookies?.['access_token'];
  if (typeof token === 'string' && token.length > 0) {
    return token;
  }

  return null;
}
