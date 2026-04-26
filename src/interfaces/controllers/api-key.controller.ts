import type { Request, Response } from 'express';
import type { IApiKeyService } from '../../use-cases/api-key/api-key.service';
import {
  ApiKeyIdParamsSchema,
  CreateApiKeyBodySchema,
} from '../../interfaces/dtos/api-key.dto';
import { ValidationError, UnauthorizedError } from '../../infrastructure/utils/errors';
import { t } from '../../infrastructure/internationalization/i18n';

export class ApiKeyController {
  constructor(private readonly apiKeyService: IApiKeyService) {}

  async create(req: Request, res: Response): Promise<void> {
    if (!req.userId) {
      throw new UnauthorizedError();
    }

    const validation = CreateApiKeyBodySchema.safeParse(req.body);

    if (!validation.success) {
      throw new ValidationError(
        t('auth.errors.validationError', 'Validation error'),
        validation.error.issues,
      );
    }

    const result = await this.apiKeyService.createApiKey(req.userId, validation.data);

    res.status(201).json({
      data: result,
    });
  }

  async list(req: Request, res: Response): Promise<void> {
    if (!req.userId) {
      throw new UnauthorizedError();
    }

    const result = await this.apiKeyService.listApiKeys(req.userId);

    res.status(200).json({
      data: result,
    });
  }

  async revoke(req: Request, res: Response): Promise<void> {
    if (!req.userId) {
      throw new UnauthorizedError();
    }

    const validation = ApiKeyIdParamsSchema.safeParse(req.params);

    if (!validation.success) {
      throw new ValidationError(
        t('auth.errors.validationError', 'Validation error'),
        validation.error.issues,
      );
    }

    const result = await this.apiKeyService.revokeApiKey(req.userId, validation.data.id);

    res.status(200).json({
      data: result,
    });
  }

  async verify(req: Request, res: Response): Promise<void> {
    if (!req.apiKeyId || !req.apiKeyUserId || !req.apiKeyName || !req.apiKeyPrefix) {
      throw new UnauthorizedError();
    }

    res.status(200).json({
      data: {
        apiKeyId: req.apiKeyId,
        userId: req.apiKeyUserId,
        name: req.apiKeyName,
        prefix: req.apiKeyPrefix,
        tenantId: req.apiKeyTenantId ?? null,
      },
    });
  }
}