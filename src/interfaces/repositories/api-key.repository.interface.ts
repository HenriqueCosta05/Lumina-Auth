export interface ApiKeyRecord {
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
}

export interface IApiKeyRepository {
  createApiKey(userId: string, name: string, keyPrefix: string, keyHash: string): Promise<ApiKeyRecord>;
  findApiKeysByUserId(userId: string): Promise<ApiKeyRecord[]>;
  findApiKeyById(apiKeyId: string): Promise<ApiKeyRecord | null>;
  findActiveApiKeyByPrefix(prefix: string): Promise<ApiKeyRecord | null>;
  revokeApiKey(apiKeyId: string): Promise<ApiKeyRecord>;
  updateLastUsedAt(apiKeyId: string, lastUsedAt: Date): Promise<void>;
  getTenantPolicy(tenantId: string): Promise<{ allowApiKeys: boolean } | null>;
}