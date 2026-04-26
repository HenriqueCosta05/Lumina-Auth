import request from 'supertest';
import { jest } from '@jest/globals';
import { createApp } from '../../src/app-factory';
import { generateAccessToken } from '../../src/infrastructure/utils/jwt';
import type { IAdminService } from '../../src/use-cases/admin/admin.service';
import type { IAuthService } from '../../src/use-cases/auth/auth.service';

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

const createMockAdminService = (): IAdminService => ({
  listUsers: jest.fn(),
  setUserStatus: jest.fn(),
  lockUser: jest.fn(),
  listUserSessions: jest.fn(),
  setTenantPolicy: jest.fn(),
  getTenantPolicy: jest.fn(),
} as IAdminService);

describe('Admin Routes Integration Tests', () => {
  let app = createApp(createMockAuthService(), undefined, createMockAdminService());
  let adminService: IAdminService;
  const adminToken = generateAccessToken('admin-1', 'admin@example.com', 'ADMIN', 'tenant-1');
  const userToken = generateAccessToken('user-1', 'user@example.com', 'USER', 'tenant-1');

  beforeEach(() => {
    adminService = createMockAdminService();
    app = createApp(createMockAuthService(), undefined, adminService);
    jest.clearAllMocks();
  });

  it('lists users for admins', async () => {
    jest.mocked(adminService.listUsers).mockResolvedValue({
      users: [
        {
          id: 'u1',
          email: 'u1@example.com',
          firstName: null,
          lastName: null,
          isActive: true,
          role: 'USER',
          tenantId: 'tenant-1',
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      meta: { page: 1, pageSize: 20, total: 1 },
    });

    const response = await request(app)
      .get('/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('meta');
    expect(response.body.data).toHaveLength(1);
  });

  it('rejects non-admin users', async () => {
    const response = await request(app)
      .get('/admin/users')
      .set('Authorization', `Bearer ${userToken}`);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe('FORBIDDEN');
  });

  it('updates tenant policy', async () => {
    jest.mocked(adminService.setTenantPolicy).mockResolvedValue({
      allowEmailPassword: true,
      allowSocialLogin: true,
      requireMfa: false,
      allowM2m: true,
      allowApiKeys: true,
    });

    const response = await request(app)
      .put('/admin/tenants/tenant-1/policy')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        allowEmailPassword: true,
        allowSocialLogin: true,
        requireMfa: false,
        allowM2m: true,
        allowApiKeys: true,
      });

    expect(response.status).toBe(200);
    expect(response.body.data.allowM2m).toBe(true);
  });
});
