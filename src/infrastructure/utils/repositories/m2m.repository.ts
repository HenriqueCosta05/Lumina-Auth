import type { PrismaClient } from '../../../generated/prisma/client';
import type { IM2mRepository, MachineClientRecord } from '../../../interfaces/repositories/m2m.repository.interface';

export class M2mRepository implements IM2mRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createClient(payload: {
    name: string;
    tenantId?: string;
    clientId: string;
    clientSecretHash: string;
    scopes: string[];
  }): Promise<MachineClientRecord> {
    if (payload.tenantId) {
      await this.prisma.tenant.upsert({
        where: { id: payload.tenantId },
        create: {
          id: payload.tenantId,
          slug: payload.tenantId,
          name: `Tenant ${payload.tenantId.slice(0, 6)}`,
        },
        update: {},
      });
    }

    return this.prisma.machineClient.create({
      data: {
        name: payload.name,
        tenantId: payload.tenantId,
        clientId: payload.clientId,
        clientSecretHash: payload.clientSecretHash,
        scopes: payload.scopes,
      },
    });
  }

  async listClients(tenantId?: string): Promise<MachineClientRecord[]> {
    return this.prisma.machineClient.findMany({
      where: tenantId ? { tenantId } : undefined,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByClientId(clientId: string): Promise<MachineClientRecord | null> {
    return this.prisma.machineClient.findUnique({
      where: { clientId },
    });
  }

  async updateLastUsedAt(clientId: string, at: Date): Promise<void> {
    await this.prisma.machineClient.update({
      where: { clientId },
      data: { lastUsedAt: at },
    });
  }

  async getTenantPolicy(tenantId: string): Promise<{ allowM2m: boolean } | null> {
    return this.prisma.tenantPolicy.findUnique({
      where: { tenantId },
      select: {
        allowM2m: true,
      },
    });
  }
}
