import type { Request, Response, NextFunction } from 'express';
import { ForbiddenError, UnauthorizedError } from '../utils/errors';
import { t } from '../internationalization/i18n';

export const requireAdmin = (req: Request, _res: Response, next: NextFunction) => {
  if (!req.userId) {
    throw new UnauthorizedError();
  }

  if (req.role !== 'ADMIN') {
    throw new ForbiddenError(t('auth.admin.forbidden', 'Administrator access required'));
  }

  next();
};
