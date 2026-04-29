import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { ApiKeyService } from '../../src/use-cases/api-key/api-key.service';
import type { IApiKeyRepository } from '../../src/interfaces/repositories/api-key.repository.interface';
import { ForbiddenError, UnauthorizedError } from '../../src/infrastructure/utils/errors';
import { hashApiKeySecret } from '../../src/infrastructure/utils/api-key';

const createMockRepository = (): IApiKeyRepository => ({
  createApiKey: jest.fn(),
  findApiKeysByUserId: jest.fn(),
  findApiKeyById: jest.fn(),
  findActiveApiKeyByPrefix: jest.fn(),
  revokeApiKey: jest.fn(),
  updateLastUsedAt: jest.fn(),
  getTenantPolicy: jest.fn(),
} as IApiKeyRepository);

describe('ApiKeyService', () => {
  let apiKeyService: ApiKeyService;
  let mockRepository: IApiKeyRepository;

  beforeEach(() => {
    mockRepository = createMockRepository();
    apiKeyService = new ApiKeyService(mockRepository);
    jest.clearAllMocks();
  });

  describe('createApiKey', () => {
    it('should create an api key and return the raw secret once', async () => {
      jest.mocked(mockRepository.createApiKey).mockImplementation(async (userId, name, keyPrefix, keyHash) => ({
        id: 'api-key-1',
        userId,
        tenantId: 'tenant-1',
        name,
        keyPrefix,
        keyHash,
        isActive: true,
        lastUsedAt: null,
        revokedAt: null,
        createdAt: new Date('2026-04-25T00:00:00.000Z'),
        updatedAt: new Date('2026-04-25T00:00:00.000Z'),
      }));

      const result = await apiKeyService.createApiKey('user-123', { name: 'GitHub App Key' });
      const [prefix, secret] = result.key.split('.');

      expect(result.id).toBe('api-key-1');
      expect(result.name).toBe('GitHub App Key');
      expect(result.prefix).toBe(prefix);
      expect(result.key).toContain('.');
      expect(mockRepository.createApiKey).toHaveBeenCalledWith(
        'user-123',
        'GitHub App Key',
        prefix,
        hashApiKeySecret(secret, prefix),
      );
    });
  });

  describe('listApiKeys', () => {
    it('should map api keys into summaries', async () => {
      jest.mocked(mockRepository.findApiKeysByUserId).mockResolvedValue([
        {
          id: 'api-key-1',
          userId: 'user-123',
          tenantId: 'tenant-1',
          name: 'Primary',
          keyPrefix: 'prefix-1',
          keyHash: 'hash-1',
          isActive: true,
          lastUsedAt: new Date('2026-04-25T00:00:00.000Z'),
          revokedAt: null,
          createdAt: new Date('2026-04-25T00:00:00.000Z'),
          updatedAt: new Date('2026-04-25T00:00:00.000Z'),
        },
      ]);

      const result = await apiKeyService.listApiKeys('user-123');

      expect(result).toEqual([
        {
          id: 'api-key-1',
          name: 'Primary',
          prefix: 'prefix-1',
          isActive: true,
          lastUsedAt: '2026-04-25T00:00:00.000Z',
          revokedAt: null,
          createdAt: '2026-04-25T00:00:00.000Z',
        },
      ]);
    });
  });

  describe('revokeApiKey', () => {
    it('should revoke a key that belongs to the user', async () => {
      jest.mocked(mockRepository.findApiKeyById).mockResolvedValue({
        id: 'api-key-1',
        userId: 'user-123',
        tenantId: 'tenant-1',
        name: 'Primary',
        keyPrefix: 'prefix-1',
        keyHash: 'hash-1',
        isActive: true,
        lastUsedAt: null,
        revokedAt: null,
        createdAt: new Date('2026-04-25T00:00:00.000Z'),
        updatedAt: new Date('2026-04-25T00:00:00.000Z'),
      });
      jest.mocked(mockRepository.revokeApiKey).mockResolvedValue({
        id: 'api-key-1',
        userId: 'user-123',
        tenantId: 'tenant-1',
        name: 'Primary',
        keyPrefix: 'prefix-1',
        keyHash: 'hash-1',
        isActive: false,
        lastUsedAt: null,
        revokedAt: new Date('2026-04-25T01:00:00.000Z'),
        createdAt: new Date('2026-04-25T00:00:00.000Z'),
        updatedAt: new Date('2026-04-25T01:00:00.000Z'),
      });

      const result = await apiKeyService.revokeApiKey('user-123', 'api-key-1');

      expect(result.isActive).toBe(false);
      expect(mockRepository.revokeApiKey).toHaveBeenCalledWith('api-key-1');
    });

    it('should reject keys owned by another user', async () => {
      jest.mocked(mockRepository.findApiKeyById).mockResolvedValue({
        id: 'api-key-1',
        userId: 'user-999',
        tenantId: 'tenant-2',
        name: 'Primary',
        keyPrefix: 'prefix-1',
        keyHash: 'hash-1',
        isActive: true,
        lastUsedAt: null,
        revokedAt: null,
        createdAt: new Date('2026-04-25T00:00:00.000Z'),
        updatedAt: new Date('2026-04-25T00:00:00.000Z'),
      });

      await expect(apiKeyService.revokeApiKey('user-123', 'api-key-1')).rejects.toBeInstanceOf(ForbiddenError);
    });
  });

  describe('authenticateApiKey', () => {
    it('should authenticate a valid api key and update last used time', async () => {
      const rawKey = 'prefix-1.super-secret-value';
      jest.mocked(mockRepository.findActiveApiKeyByPrefix).mockResolvedValue({
        id: 'api-key-1',
        userId: 'user-123',
        tenantId: 'tenant-1',
        name: 'Primary',
        keyPrefix: 'prefix-1',
        keyHash: hashApiKeySecret('super-secret-value'),
        isActive: true,
        lastUsedAt: null,
        revokedAt: null,
        createdAt: new Date('2026-04-25T00:00:00.000Z'),
        updatedAt: new Date('2026-04-25T00:00:00.000Z'),
      });
      jest.mocked(mockRepository.updateLastUsedAt).mockResolvedValue(undefined);

      const result = await apiKeyService.authenticateApiKey(rawKey);

      expect(result).toEqual({
        apiKeyId: 'api-key-1',
        userId: 'user-123',
        name: 'Primary',
        prefix: 'prefix-1',
        tenantId: 'tenant-1',
      });
      expect(mockRepository.updateLastUsedAt).toHaveBeenCalled();
    });

    it('should reject invalid keys', async () => {
      await expect(apiKeyService.authenticateApiKey('invalid')).rejects.toBeInstanceOf(UnauthorizedError);
    });

    it('should reject tenant-mismatched API key usage', async () => {
      const rawKey = 'prefix-1.super-secret-value';
      jest.mocked(mockRepository.findActiveApiKeyByPrefix).mockResolvedValue({
        id: 'api-key-1',
        userId: 'user-123',
        tenantId: 'tenant-a',
        name: 'Primary',
        keyPrefix: 'prefix-1',
        keyHash: hashApiKeySecret('super-secret-value'),
        isActive: true,
        lastUsedAt: null,
        revokedAt: null,
        createdAt: new Date('2026-04-25T00:00:00.000Z'),
        updatedAt: new Date('2026-04-25T00:00:00.000Z'),
      });

      await expect(apiKeyService.authenticateApiKey(rawKey, 'tenant-b')).rejects.toBeInstanceOf(ForbiddenError);
    });

    it('should reject API key auth when tenant policy disables API keys', async () => {
      const rawKey = 'prefix-1.super-secret-value';
      jest.mocked(mockRepository.findActiveApiKeyByPrefix).mockResolvedValue({
        id: 'api-key-1',
        userId: 'user-123',
        tenantId: 'tenant-a',
        name: 'Primary',
        keyPrefix: 'prefix-1',
        keyHash: hashApiKeySecret('super-secret-value'),
        isActive: true,
        lastUsedAt: null,
        revokedAt: null,
        createdAt: new Date('2026-04-25T00:00:00.000Z'),
        updatedAt: new Date('2026-04-25T00:00:00.000Z'),
      });
      jest.mocked(mockRepository.getTenantPolicy).mockResolvedValue({ allowApiKeys: false });

      await expect(apiKeyService.authenticateApiKey(rawKey, 'tenant-a')).rejects.toBeInstanceOf(ForbiddenError);
    });
  });
});
