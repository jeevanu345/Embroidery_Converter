import type { Request, Response, NextFunction } from 'express';

/**
 * Wraps async Express route handlers to catch rejected promises
 * and pass them to next() for error handling.
 *
 * Usage: router.post('/', asyncHandler(async (req, res) => { ... }))
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
