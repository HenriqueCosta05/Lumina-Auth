import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { NotFoundError } from '../../src/infrastructure/utils/errors';
import type { IAdminRepository } from '../../src/interfaces/repositories/admin.repository.interface';
import { AdminService } from '../../src/use-cases/admin/admin.service';

const createMockRepository = (): IAdminRepository => ({
  listUsers: jest.fn(),
  setUserActiveStatus: jest.fn(),
  lockUser: jest.fn(),
  listUserSessions: jest.fn(),
  upsertTenantPolicy: jest.fn(),
  getTenantPolicy: jest.fn(),
} as unknown as IAdminRepository);

describe('AdminService', () => {
  let service: AdminService;
  let repository: IAdminRepository;

  beforeEach(() => {
    repository = createMockRepository();
    service = new AdminService(repository);
    jest.clearAllMocks();
  });

  it('lists users with pagination meta', async () => {
    jest.mocked(repository.listUsers).mockResolvedValue({
      users: [
        {
          id: 'u1',
          email: 'admin@example.com',
          firstName: 'Admin',
          lastName: 'User',
          isActive: true,
          role: 'ADMIN',
          tenantId: 'tenant-1',
          createdAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ],
      total: 1,
    });

    const result = await service.listUsers(1, 20);

    expect(result.meta.total).toBe(1);
    expect(result.users[0]?.role).toBe('ADMIN');
  });

  it('throws when tenant policy is not found', async () => {
    jest.mocked(repository.getTenantPolicy).mockResolvedValue(null);

    await expect(service.getTenantPolicy('tenant-1')).rejects.toThrow(NotFoundError);
  });
});
