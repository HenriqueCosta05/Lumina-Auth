import request from 'supertest';
import { jest } from '@jest/globals';
import { createApp } from '../../src/app-factory';
import type { IAuthService } from '../../src/use-cases/auth/auth.service';
import type { IApiKeyService } from '../../src/use-cases/api-key/api-key.service';
import { generateAccessToken } from '../../src/infrastructure/utils/jwt';

const createMockAuthService = (): IAuthService => ({
  register: jest.fn(),
  login: jest.fn(),
  socialLogin: jest.fn(),
  refreshToken: jest.fn(),
  logout: jest.fn(),
  getUserProfile: jest.fn(),
  setupMfa: jest.fn(),
  enableMfa: jest.fn(),
  disableMfa: jest.fn(),
  listSessions: jest.fn(),
  revokeSession: jest.fn(),
  exportGdprData: jest.fn(),
  deleteGdprData: jest.fn(),
} as IAuthService);

const createMockApiKeyService = (): IApiKeyService => ({
  createApiKey: jest.fn(),
  listApiKeys: jest.fn(),
  revokeApiKey: jest.fn(),
  authenticateApiKey: jest.fn(),
} as IApiKeyService);

describe('Api Key Routes Integration Tests', () => {
  let authService: IAuthService;
  let apiKeyService: IApiKeyService;
  let app = createApp(createMockAuthService(), createMockApiKeyService());
  let accessToken: string;

  beforeEach(() => {
    authService = createMockAuthService();
    apiKeyService = createMockApiKeyService();
    app = createApp(authService, apiKeyService);
    accessToken = generateAccessToken('user-123', 'test@example.com', 'USER');
    jest.clearAllMocks();
  });

  describe('POST /auth/api-keys', () => {
    it('should create a new api key for the authenticated user', async () => {
      jest.mocked(apiKeyService.createApiKey).mockResolvedValue({
        id: 'api-key-1',
        name: 'Third-party integration',
        prefix: 'prefix-1',
        key: 'prefix-1.super-secret',
        createdAt: '2026-04-25T00:00:00.000Z',
      });

      const response = await request(app)
        .post('/auth/api-keys')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'Third-party integration' });

      expect(response.status).toBe(201);
      expect(response.body.data).toHaveProperty('key');
      expect(response.body.data).toHaveProperty('prefix', 'prefix-1');
    });

    it('should reject invalid payloads', async () => {
      const response = await request(app)
        .post('/auth/api-keys')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ name: 'a' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /auth/api-keys', () => {
    it('should list the authenticated user api keys', async () => {
      jest.mocked(apiKeyService.listApiKeys).mockResolvedValue([
        {
          id: 'api-key-1',
          name: 'Primary',
          prefix: 'prefix-1',
          isActive: true,
          lastUsedAt: null,
          revokedAt: null,
          createdAt: '2026-04-25T00:00:00.000Z',
        },
      ]);

      const response = await request(app)
        .get('/auth/api-keys')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
    });
  });

  describe('DELETE /auth/api-keys/:id', () => {
    it('should revoke the selected api key', async () => {
      jest.mocked(apiKeyService.revokeApiKey).mockResolvedValue({
        id: 'api-key-1',
        name: 'Primary',
        prefix: 'prefix-1',
        isActive: false,
        lastUsedAt: null,
        revokedAt: '2026-04-25T01:00:00.000Z',
        createdAt: '2026-04-25T00:00:00.000Z',
      });

      const response = await request(app)
        .delete('/auth/api-keys/api-key-1')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveProperty('isActive', false);
    });
  });

  describe('GET /integrations/me', () => {
    it('should authenticate a request using x-api-key', async () => {
      jest.mocked(apiKeyService.authenticateApiKey).mockResolvedValue({
        apiKeyId: 'api-key-1',
        userId: 'user-123',
        name: 'Primary',
        prefix: 'prefix-1',
        tenantId: 'tenant-1',
      });

      const response = await request(app)
        .get('/integrations/me')
        .set('x-api-key', 'prefix-1.super-secret');

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveProperty('apiKeyId', 'api-key-1');
      expect(response.body.data).toHaveProperty('userId', 'user-123');
      expect(response.body.data).toHaveProperty('tenantId', 'tenant-1');
    });

    it('should reject missing api keys', async () => {
      const response = await request(app).get('/integrations/me');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });
  });
});
