import { createHash, randomBytes } from 'node:crypto';
import { ForbiddenError, UnauthorizedError } from '../../infrastructure/utils/errors';
import { t } from '../../infrastructure/internationalization/i18n';
import { generateMachineAccessToken } from '../../infrastructure/utils/jwt';
import type { CreateM2mClientBodyDto, M2mTokenBodyDto } from '../../interfaces/dtos/m2m.dto';
import type { IM2mRepository } from '../../interfaces/repositories/m2m.repository.interface';

function hashSecret(secret: string): string {
  return createHash('sha256').update(secret).digest('hex');
}

export interface IM2mService {
  createClient(payload: CreateM2mClientBodyDto, requesterTenantId?: string): Promise<{
    id: string;
    clientId: string;
    clientSecret: string;
    name: string;
    tenantId?: string | null;
    scopes: string[];
    createdAt: string;
  }>;
  listClients(tenantId?: string): Promise<Array<{ id: string; clientId: string; name: string; tenantId?: string | null; scopes: string[]; isActive: boolean; createdAt: string }>>;
  token(payload: M2mTokenBodyDto, tenantId?: string): Promise<{ accessToken: string; tokenType: 'Bearer'; expiresIn: number; scope: string }>;
}

export class M2mService implements IM2mService {
  constructor(private readonly m2mRepository: IM2mRepository) {}

  async createClient(payload: CreateM2mClientBodyDto, requesterTenantId?: string) {
    if (requesterTenantId && payload.tenantId && payload.tenantId !== requesterTenantId) {
      throw new ForbiddenError(t('auth.tenant.crossTenantDenied', 'Client does not belong to this tenant'));
    }

    const secret = randomBytes(24).toString('base64url');
    const clientId = `m2m_${randomBytes(12).toString('hex')}`;
    const resolvedTenantId = payload.tenantId ?? requesterTenantId;

    const client = await this.m2mRepository.createClient({
      name: payload.name,
      tenantId: resolvedTenantId,
      clientId,
      clientSecretHash: hashSecret(secret),
      scopes: payload.scopes,
    });

    return {
      id: client.id,
      clientId: client.clientId,
      clientSecret: secret,
      name: client.name,
      tenantId: client.tenantId,
      scopes: client.scopes,
      createdAt: client.createdAt.toISOString(),
    };
  }

  async listClients(tenantId?: string) {
    const clients = await this.m2mRepository.listClients(tenantId);

    return clients.map(client => ({
      id: client.id,
      clientId: client.clientId,
      name: client.name,
      tenantId: client.tenantId,
      scopes: client.scopes,
      isActive: client.isActive,
      createdAt: client.createdAt.toISOString(),
    }));
  }

  async token(payload: M2mTokenBodyDto, tenantId?: string) {
    const client = await this.m2mRepository.findByClientId(payload.clientId);

    if (!client || !client.isActive) {
      throw new UnauthorizedError(t('auth.m2m.invalidClient', 'Invalid machine client credentials'));
    }

    if (client.clientSecretHash !== hashSecret(payload.clientSecret)) {
      throw new UnauthorizedError(t('auth.m2m.invalidClient', 'Invalid machine client credentials'));
    }

    if (tenantId && client.tenantId && client.tenantId !== tenantId) {
      throw new ForbiddenError(t('auth.tenant.crossTenantDenied', 'Client does not belong to this tenant'));
    }

    if (client.tenantId) {
      const policy = await this.m2mRepository.getTenantPolicy(client.tenantId);
      if (policy && !policy.allowM2m) {
        throw new ForbiddenError(t('auth.m2m.disabled', 'M2M authentication is disabled for this tenant'));
      }
    }

    const requestedScopes = payload.scope ? payload.scope.split(' ').filter(Boolean) : client.scopes;
    const grantedScopes = requestedScopes.filter(scope => client.scopes.includes(scope));

    const accessToken = generateMachineAccessToken(client.clientId, grantedScopes, client.tenantId ?? undefined);

    await this.m2mRepository.updateLastUsedAt(client.clientId, new Date());

    return {
      accessToken,
      tokenType: 'Bearer' as const,
      expiresIn: 900,
      scope: grantedScopes.join(' '),
    };
  }
}
