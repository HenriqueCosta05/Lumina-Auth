import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors';
import { t } from '../internationalization/i18n';
import type { ZodError } from 'zod';

export interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export const errorHandler = (_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const err = _err;
  console.error('Error:', err);

  // Handle Zod validation errors
  if (err && typeof err === 'object' && 'issues' in err) {
    const zodError = err as ZodError;
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: t('auth.errors.validationError', 'Validation error'),
        details: zodError.issues.map(issue => ({
          path: issue.path,
          message: issue.message,
        })),
      },
    } as ErrorResponse);
  }

  // Handle AppError
  if (err instanceof AppError) {
    const errorResponse: ErrorResponse = {
      error: {
        code: err.code,
        message: err.message,
      },
    };
    
    if (err.details) {
      errorResponse.error.details = err.details;
    }
    
    return res.status(err.statusCode).json(errorResponse);
  }

  // Handle JWT errors
  if (err && typeof err === 'object' && 'name' in err) {
    const error = err as { name: string; message: string };
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({
        error: {
          code: 'UNAUTHORIZED',
          message: t('auth.token.invalidToken', 'Invalid or expired token'),
        },
      } as ErrorResponse);
    }
  }

  // Default error response
  return res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: t('auth.errors.internalServerError', 'Internal server error. Please try again later'),
    },
  } as ErrorResponse);
};
