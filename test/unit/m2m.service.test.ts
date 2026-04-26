import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ForbiddenError, UnauthorizedError } from '../../src/infrastructure/utils/errors';
import type { IM2mRepository } from '../../src/interfaces/repositories/m2m.repository.interface';
import { M2mService } from '../../src/use-cases/m2m/m2m.service';

const createMockRepository = (): IM2mRepository => ({
  createClient: jest.fn(),
  listClients: jest.fn(),
  findByClientId: jest.fn(),
  updateLastUsedAt: jest.fn(),
  getTenantPolicy: jest.fn(),
} as unknown as IM2mRepository);

describe('M2mService', () => {
  let service: M2mService;
  let repository: IM2mRepository;

  beforeEach(() => {
    repository = createMockRepository();
    service = new M2mService(repository);
    jest.clearAllMocks();
  });

  it('creates machine client and returns secret once', async () => {
    jest.mocked(repository.createClient).mockResolvedValue({
      id: 'mc-1',
      tenantId: 'tenant-a',
      name: 'Billing Worker',
      clientId: 'm2m_abc',
      clientSecretHash: 'hash',
      scopes: ['billing:read'],
      isActive: true,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      lastUsedAt: null,
    });

    const result = await service.createClient({
      name: 'Billing Worker',
      tenantId: 'tenant-a',
      scopes: ['billing:read'],
    });

    expect(result.clientId).toBe('m2m_abc');
    expect(result.clientSecret).toBeDefined();
    expect(result.scopes).toEqual(['billing:read']);
  });

  it('rejects client creation outside requester tenant scope', async () => {
    await expect(
      service.createClient(
        {
          name: 'Cross Tenant Worker',
          tenantId: 'tenant-b',
          scopes: [],
        },
        'tenant-a',
      ),
    ).rejects.toThrow(ForbiddenError);
  });

  it('lists clients using tenant filter when provided', async () => {
    jest.mocked(repository.listClients).mockResolvedValue([]);

    await service.listClients('tenant-a');

    expect(repository.listClients).toHaveBeenCalledWith('tenant-a');
  });

  it('rejects invalid credentials on token issue', async () => {
    jest.mocked(repository.findByClientId).mockResolvedValue(null);

    await expect(
      service.token({ clientId: 'missing', clientSecret: 'bad', scope: undefined }),
    ).rejects.toThrow(UnauthorizedError);
  });

  it('rejects token when tenant policy disables M2M', async () => {
    jest.mocked(repository.findByClientId).mockResolvedValue({
      id: 'mc-1',
      tenantId: 'tenant-a',
      name: 'Billing Worker',
      clientId: 'm2m_abc',
      clientSecretHash: 'x',
      scopes: ['billing:read'],
      isActive: true,
      createdAt: new Date(),
      lastUsedAt: null,
    });
    jest.mocked(repository.getTenantPolicy).mockResolvedValue({ allowM2m: false });

    await expect(
      service.token({ clientId: 'm2m_abc', clientSecret: 'secret', scope: undefined }),
    ).rejects.toThrow(UnauthorizedError);

    // Force matching secret hash and verify policy path
    jest.mocked(repository.findByClientId).mockResolvedValue({
      id: 'mc-1',
      tenantId: 'tenant-a',
      name: 'Billing Worker',
      clientId: 'm2m_abc',
      clientSecretHash: '2bb80d537b1da3e38bd30361aa855686bde0eacd7162fef6a25fe97bf527a25b',
      scopes: ['billing:read'],
      isActive: true,
      createdAt: new Date(),
      lastUsedAt: null,
    });

    await expect(
      service.token({ clientId: 'm2m_abc', clientSecret: 'secret', scope: undefined }),
    ).rejects.toThrow(ForbiddenError);
  });
});
