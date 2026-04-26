import { z } from 'zod';

export const CreateApiKeyBodySchema = z.object({
  name: z.string().trim().min(3, 'API key name must be at least 3 characters').max(120, 'API key name must be at most 120 characters'),
});

export const ApiKeyIdParamsSchema = z.object({
  id: z.string().min(1, 'API key id is required'),
});

export const EmptyObjectSchema = z.object({}).strict();

export type CreateApiKeyBodyDto = z.infer<typeof CreateApiKeyBodySchema>;
export type ApiKeyIdParamsDto = z.infer<typeof ApiKeyIdParamsSchema>;
export type EmptyObjectDto = z.infer<typeof EmptyObjectSchema>;

export interface ApiKeySummaryDto {
  id: string;
  name: string;
  prefix: string;
  isActive: boolean;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface CreatedApiKeyDto {
  id: string;
  name: string;
  prefix: string;
  key: string;
  createdAt: string;
}

export interface ApiKeyAuthContextDto {
  apiKeyId: string;
  userId: string;
  name: string;
  prefix: string;
  tenantId: string | null;
}