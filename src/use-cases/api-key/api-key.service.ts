import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError } from '../../infrastructure/utils/errors';
import { t } from '../../infrastructure/internationalization/i18n';
import {
  generateApiKeyCredentials,
  hashApiKeySecret,
  parseApiKey,
  verifyApiKeySecret,
} from '../../infrastructure/utils/api-key';
import type { IApiKeyRepository, ApiKeyRecord } from '../../interfaces/repositories/api-key.repository.interface';
import type {
  ApiKeyAuthContextDto,
  ApiKeySummaryDto,
  CreatedApiKeyDto,
  CreateApiKeyBodyDto,
} from '../../interfaces/dtos/api-key.dto';

export interface IApiKeyService {
  createApiKey(userId: string, payload: CreateApiKeyBodyDto): Promise<CreatedApiKeyDto>;
  listApiKeys(userId: string): Promise<ApiKeySummaryDto[]>;
  revokeApiKey(userId: string, apiKeyId: string): Promise<ApiKeySummaryDto>;
  authenticateApiKey(rawKey: string, tenantId?: string): Promise<ApiKeyAuthContextDto>;
}

function toSummaryDto(apiKey: ApiKeyRecord): ApiKeySummaryDto {
  return {
    id: apiKey.id,
    name: apiKey.name,
    prefix: apiKey.keyPrefix,
    isActive: apiKey.isActive,
    lastUsedAt: apiKey.lastUsedAt?.toISOString() ?? null,
    revokedAt: apiKey.revokedAt?.toISOString() ?? null,
    createdAt: apiKey.createdAt.toISOString(),
  };
}

export class ApiKeyService implements IApiKeyService {
  constructor(private readonly apiKeyRepository: IApiKeyRepository) {}

  async createApiKey(userId: string, payload: CreateApiKeyBodyDto): Promise<CreatedApiKeyDto> {
    const credentials = generateApiKeyCredentials();
    const keyHash = hashApiKeySecret(credentials.secret, credentials.prefix);

    const apiKey = await this.apiKeyRepository.createApiKey(userId, payload.name, credentials.prefix, keyHash);

    return {
      id: apiKey.id,
      name: apiKey.name,
      prefix: apiKey.keyPrefix,
      key: credentials.rawKey,
      createdAt: apiKey.createdAt.toISOString(),
    };
  }

  async listApiKeys(userId: string): Promise<ApiKeySummaryDto[]> {
    const apiKeys = await this.apiKeyRepository.findApiKeysByUserId(userId);
    return apiKeys.map(toSummaryDto);
  }

  async revokeApiKey(userId: string, apiKeyId: string): Promise<ApiKeySummaryDto> {
    const apiKey = await this.apiKeyRepository.findApiKeyById(apiKeyId);

    if (!apiKey) {
      throw new NotFoundError('API key');
    }

    if (apiKey.userId !== userId) {
      throw new ForbiddenError(t('auth.apiKeys.forbidden', 'You do not have permission to modify this API key'));
    }

    if (!apiKey.isActive || apiKey.revokedAt) {
      throw new ConflictError(t('auth.apiKeys.alreadyRevoked', 'API key is already revoked'));
    }

    const revokedApiKey = await this.apiKeyRepository.revokeApiKey(apiKeyId);
    return toSummaryDto(revokedApiKey);
  }

  async authenticateApiKey(rawKey: string, tenantId?: string): Promise<ApiKeyAuthContextDto> {
    const parsedKey = parseApiKey(rawKey);

    if (!parsedKey) {
      throw new UnauthorizedError(t('auth.apiKeys.invalidKey', 'Invalid API key'));
    }

    const apiKey = await this.apiKeyRepository.findActiveApiKeyByPrefix(parsedKey.prefix);

    if (!apiKey || !apiKey.isActive || apiKey.revokedAt) {
      throw new UnauthorizedError(t('auth.apiKeys.invalidKey', 'Invalid API key'));
    }

    if (!verifyApiKeySecret(parsedKey.secret, apiKey.keyHash)) {
      throw new UnauthorizedError(t('auth.apiKeys.invalidKey', 'Invalid API key'));
    }

    if (tenantId && apiKey.tenantId !== tenantId) {
      throw new ForbiddenError(t('auth.tenant.crossTenantDenied', 'This identity does not belong to the current tenant'));
    }

    if (apiKey.tenantId) {
      const policy = await this.apiKeyRepository.getTenantPolicy(apiKey.tenantId);

      if (policy && !policy.allowApiKeys) {
        throw new ForbiddenError(t('auth.apiKeys.disabled', 'API key authentication is disabled for this tenant'));
      }
    }

    await this.apiKeyRepository.updateLastUsedAt(apiKey.id, new Date());

    return {
      apiKeyId: apiKey.id,
      userId: apiKey.userId,
      name: apiKey.name,
      prefix: apiKey.keyPrefix,
      tenantId: apiKey.tenantId,
    };
  }
}