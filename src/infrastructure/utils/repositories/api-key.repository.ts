import type { PrismaClient } from '../../../generated/prisma/client';
import type { IApiKeyRepository, ApiKeyRecord } from '../../../interfaces/repositories/api-key.repository.interface';

function mapApiKeyRecord(record: {
  id: string;
  userId: string;
  tenantId: string | null;
  name: string;
  keyPrefix: string;
  keyHash: string;
  isActive: boolean;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): ApiKeyRecord {
  return record;
}

export class ApiKeyRepository implements IApiKeyRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createApiKey(userId: string, name: string, keyPrefix: string, keyHash: string): Promise<ApiKeyRecord> {
    const apiKey = await this.prisma.apiKey.create({
      data: {
        userId,
        name,
        keyPrefix,
        keyHash,
      },
      include: {
        user: {
          select: {
            tenantId: true,
          },
        },
      },
    });

    return mapApiKeyRecord({
      id: apiKey.id,
      userId: apiKey.userId,
      tenantId: apiKey.user.tenantId,
      name: apiKey.name,
      keyPrefix: apiKey.keyPrefix,
      keyHash: apiKey.keyHash,
      isActive: apiKey.isActive,
      lastUsedAt: apiKey.lastUsedAt,
      revokedAt: apiKey.revokedAt,
      createdAt: apiKey.createdAt,
      updatedAt: apiKey.updatedAt,
    });
  }

  async findApiKeysByUserId(userId: string): Promise<ApiKeyRecord[]> {
    const apiKeys = await this.prisma.apiKey.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            tenantId: true,
          },
        },
      },
    });

    return apiKeys.map(apiKey =>
      mapApiKeyRecord({
        id: apiKey.id,
        userId: apiKey.userId,
        tenantId: apiKey.user.tenantId,
        name: apiKey.name,
        keyPrefix: apiKey.keyPrefix,
        keyHash: apiKey.keyHash,
        isActive: apiKey.isActive,
        lastUsedAt: apiKey.lastUsedAt,
        revokedAt: apiKey.revokedAt,
        createdAt: apiKey.createdAt,
        updatedAt: apiKey.updatedAt,
      }),
    );
  }

  async findApiKeyById(apiKeyId: string): Promise<ApiKeyRecord | null> {
    const apiKey = await this.prisma.apiKey.findUnique({
      where: { id: apiKeyId },
      include: {
        user: {
          select: {
            tenantId: true,
          },
        },
      },
    });

    return apiKey
      ? mapApiKeyRecord({
          id: apiKey.id,
          userId: apiKey.userId,
          tenantId: apiKey.user.tenantId,
          name: apiKey.name,
          keyPrefix: apiKey.keyPrefix,
          keyHash: apiKey.keyHash,
          isActive: apiKey.isActive,
          lastUsedAt: apiKey.lastUsedAt,
          revokedAt: apiKey.revokedAt,
          createdAt: apiKey.createdAt,
          updatedAt: apiKey.updatedAt,
        })
      : null;
  }

  async findActiveApiKeyByPrefix(prefix: string): Promise<ApiKeyRecord | null> {
    const apiKey = await this.prisma.apiKey.findFirst({
      where: {
        keyPrefix: prefix,
        isActive: true,
        revokedAt: null,
      },
      include: {
        user: {
          select: {
            tenantId: true,
          },
        },
      },
    });

    return apiKey
      ? mapApiKeyRecord({
          id: apiKey.id,
          userId: apiKey.userId,
          tenantId: apiKey.user.tenantId,
          name: apiKey.name,
          keyPrefix: apiKey.keyPrefix,
          keyHash: apiKey.keyHash,
          isActive: apiKey.isActive,
          lastUsedAt: apiKey.lastUsedAt,
          revokedAt: apiKey.revokedAt,
          createdAt: apiKey.createdAt,
          updatedAt: apiKey.updatedAt,
        })
      : null;
  }

  async revokeApiKey(apiKeyId: string): Promise<ApiKeyRecord> {
    const apiKey = await this.prisma.apiKey.update({
      where: { id: apiKeyId },
      data: {
        isActive: false,
        revokedAt: new Date(),
      },
      include: {
        user: {
          select: {
            tenantId: true,
          },
        },
      },
    });

    return mapApiKeyRecord({
      id: apiKey.id,
      userId: apiKey.userId,
      tenantId: apiKey.user.tenantId,
      name: apiKey.name,
      keyPrefix: apiKey.keyPrefix,
      keyHash: apiKey.keyHash,
      isActive: apiKey.isActive,
      lastUsedAt: apiKey.lastUsedAt,
      revokedAt: apiKey.revokedAt,
      createdAt: apiKey.createdAt,
      updatedAt: apiKey.updatedAt,
    });
  }

  async updateLastUsedAt(apiKeyId: string, lastUsedAt: Date): Promise<void> {
    await this.prisma.apiKey.update({
      where: { id: apiKeyId },
      data: { lastUsedAt },
    });
  }

  async getTenantPolicy(tenantId: string): Promise<{ allowApiKeys: boolean } | null> {
    return this.prisma.tenantPolicy.findUnique({
      where: { tenantId },
      select: {
        allowApiKeys: true,
      },
    });
  }
}