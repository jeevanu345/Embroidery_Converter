import type { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';

function extractZodDetails(err: ZodError): Array<{ field: string; message: string }> {
  return err.errors.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));
}

export function validate(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req.body);
      req.body = parsed;
      next();
    } catch (caught: unknown) {
      if (caught instanceof ZodError) {
        const details = extractZodDetails(caught);
        res.status(400).json({
          success: false,
          data: null,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Request validation failed',
            details,
          },
        });
        return;
      }
      next(caught);
    }
  };
}

export function validateQuery(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req.query);
      (req as unknown as Record<string, unknown>).query = parsed;
      next();
    } catch (caught: unknown) {
      if (caught instanceof ZodError) {
        const details = extractZodDetails(caught);
        res.status(400).json({
          success: false,
          data: null,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Query parameter validation failed',
            details,
          },
        });
        return;
      }
      next(caught);
    }
  };
}
