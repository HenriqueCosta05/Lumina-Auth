import type { Request } from 'express';

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      email?: string;
      role?: 'USER' | 'ADMIN';
      tenantId?: string;
      token?: string;
      apiKeyId?: string;
      apiKeyUserId?: string;
      apiKeyName?: string;
      apiKeyPrefix?: string;
      apiKeyTenantId?: string;
      machineClientId?: string;
      machineScopes?: string[];
    }
  }
}
