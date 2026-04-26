import type { Request, Response, NextFunction } from 'express';
import { asyncHandler } from './async-handler';
import { UnauthorizedError } from '../utils/errors';
import { t } from '../internationalization/i18n';
import type { IApiKeyService } from '../../use-cases/api-key/api-key.service';

export const authenticateApiKey = (apiKeyService: IApiKeyService) =>
  asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
    const apiKey = req.headers['x-api-key'];

    if (typeof apiKey !== 'string' || apiKey.trim().length === 0) {
      throw new UnauthorizedError(t('auth.apiKeys.missingKey', 'API key is required'));
    }

    const context = await apiKeyService.authenticateApiKey(apiKey.trim(), req.tenantId);

    req.apiKeyId = context.apiKeyId;
    req.apiKeyUserId = context.userId;
    req.apiKeyName = context.name;
    req.apiKeyPrefix = context.prefix;
    req.apiKeyTenantId = context.tenantId ?? undefined;

    next();
  });