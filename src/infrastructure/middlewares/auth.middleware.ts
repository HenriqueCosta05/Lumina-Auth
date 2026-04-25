import type { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/jwt';
import { UnauthorizedError } from '../utils/errors';
import { t } from '../internationalization/i18n';

export const authenticateToken = (req: Request, _res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

  if (!token) {
    throw new UnauthorizedError();
  }

  try {
    const decoded = verifyAccessToken(token);
    req.userId = decoded.userId;
    req.email = decoded.email;
    req.token = token;
    next();
  } catch (error) {
    throw new UnauthorizedError(t('auth.token.invalidToken', 'Invalid or expired token'));
  }
};
