import type { Request, Response, NextFunction } from 'express';

/**
 * Wraps async controller methods to catch errors and pass to error handler
 */
export const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
