import type { Request, Response, NextFunction } from 'express';

export const resolveTenant = (req: Request, _res: Response, next: NextFunction) => {
  const tenantIdHeader = req.headers['x-tenant-id'];

  if (typeof tenantIdHeader === 'string' && tenantIdHeader.trim().length > 0) {
    req.tenantId = tenantIdHeader.trim();
  }

  next();
};
