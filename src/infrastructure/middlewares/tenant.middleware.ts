import type { Request, Response, NextFunction } from 'express';

export const resolveTenant = (req: Request, _res: Response, next: NextFunction) => {
  // Accept either `x-tenant-id` or `x-tenant` headers.
  // Headers can be a string or an array when multiple values are provided by proxies.
  const headerValue = req.headers['x-tenant-id'] ?? req.headers['x-tenant'];

  let tenantId: string | undefined;

  if (Array.isArray(headerValue) && headerValue.length > 0) {
    tenantId = headerValue[0];
  } else if (typeof headerValue === 'string') {
    tenantId = headerValue;
  }

  if (tenantId && tenantId.trim().length > 0) {
    req.tenantId = tenantId.trim();
  }

  next();
};
