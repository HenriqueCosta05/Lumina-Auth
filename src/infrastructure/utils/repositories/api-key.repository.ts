import type { PrismaClient } from '../../../generated/prisma/client';
import type { IApiKeyRepository, ApiKeyRecord } from '../../../interfaces/repositories/api-key.repository.interface';

function mapApiKeyRecord(record: {
  id: string;
  userId: string;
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
    });

    return mapApiKeyRecord(apiKey);
  }

  async findApiKeysByUserId(userId: string): Promise<ApiKeyRecord[]> {
    const apiKeys = await this.prisma.apiKey.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    return apiKeys.map(mapApiKeyRecord);
  }

  async findApiKeyById(apiKeyId: string): Promise<ApiKeyRecord | null> {
    const apiKey = await this.prisma.apiKey.findUnique({
      where: { id: apiKeyId },
    });

    return apiKey ? mapApiKeyRecord(apiKey) : null;
  }

  async findActiveApiKeyByPrefix(prefix: string): Promise<ApiKeyRecord | null> {
    const apiKey = await this.prisma.apiKey.findFirst({
      where: {
        keyPrefix: prefix,
        isActive: true,
        revokedAt: null,
      },
    });

    return apiKey ? mapApiKeyRecord(apiKey) : null;
  }

  async revokeApiKey(apiKeyId: string): Promise<ApiKeyRecord> {
    const apiKey = await this.prisma.apiKey.update({
      where: { id: apiKeyId },
      data: {
        isActive: false,
        revokedAt: new Date(),
      },
    });

    return mapApiKeyRecord(apiKey);
  }

  async updateLastUsedAt(apiKeyId: string, lastUsedAt: Date): Promise<void> {
    await this.prisma.apiKey.update({
      where: { id: apiKeyId },
      data: { lastUsedAt },
    });
  }
}