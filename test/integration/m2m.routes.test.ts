import request from 'supertest';
import { jest } from '@jest/globals';
import { createApp } from '../../src/app-factory';
import { generateAccessToken } from '../../src/infrastructure/utils/jwt';
import type { IAuthService } from '../../src/use-cases/auth/auth.service';
import type { IM2mService } from '../../src/use-cases/m2m/m2m.service';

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

const createMockM2mService = (): IM2mService => ({
  token: jest.fn(),
  createClient: jest.fn(),
  listClients: jest.fn(),
} as IM2mService);

describe('M2M Routes Integration Tests', () => {
  let m2mService: IM2mService;
  let app = createApp(createMockAuthService(), undefined, undefined, createMockM2mService());
  const adminToken = generateAccessToken('admin-1', 'admin@example.com', 'ADMIN', 'tenant-1');

  beforeEach(() => {
    m2mService = createMockM2mService();
    app = createApp(createMockAuthService(), undefined, undefined, m2mService);
    jest.clearAllMocks();
  });

  it('issues machine token', async () => {
    jest.mocked(m2mService.token).mockResolvedValue({
      accessToken: 'machine-token',
      tokenType: 'Bearer',
      expiresIn: 900,
      scope: 'read write',
    });

    const response = await request(app)
      .post('/m2m/token')
      .send({ clientId: 'm2m_a', clientSecret: 'secret', scope: 'read write' });

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveProperty('tokenType', 'Bearer');
  });

  it('creates machine client for admins', async () => {
    jest.mocked(m2mService.createClient).mockResolvedValue({
      id: 'mc-1',
      clientId: 'm2m_abc',
      clientSecret: 'secret',
      name: 'Worker',
      tenantId: 'tenant-1',
      scopes: ['read'],
      createdAt: '2026-01-01T00:00:00.000Z',
    });

    const response = await request(app)
      .post('/m2m/clients')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Worker', tenantId: 'tenant-1', scopes: ['read'] });

    expect(response.status).toBe(201);
    expect(response.body.data).toHaveProperty('clientId');
    expect(m2mService.createClient).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: 'tenant-1' }),
      'tenant-1',
    );
  });

  it('lists machine clients scoped to admin tenant', async () => {
    jest.mocked(m2mService.listClients).mockResolvedValue([]);

    const response = await request(app)
      .get('/m2m/clients')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(m2mService.listClients).toHaveBeenCalledWith('tenant-1');
  });
});
