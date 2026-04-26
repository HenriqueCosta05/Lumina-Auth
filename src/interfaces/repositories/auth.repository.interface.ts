import type { User } from '../../generated/prisma/client';

export interface SessionRecord {
  id: string;
  deviceName: string | null;
  userAgent: string | null;
  ipHash: string | null;
  lastSeenAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface SocialAccountRecord {
  provider: 'GOOGLE' | 'GITHUB' | 'META';
  email: string | null;
  createdAt: Date;
}

export interface TenantPolicyRecord {
  allowEmailPassword: boolean;
  allowSocialLogin: boolean;
  requireMfa: boolean;
  allowM2m: boolean;
  allowApiKeys: boolean;
}

export interface GdprExportRecord {
  user: User;
  sessions: SessionRecord[];
  socialAccounts: SocialAccountRecord[];
  apiKeys: Array<{
    id: string;
    name: string;
    createdAt: Date;
    revokedAt: Date | null;
  }>;
}

export interface IAuthRepository {
  findUserByEmail(email: string): Promise<User | null>;
  findUserById(id: string): Promise<User | null>;
  findUserByProviderAccount(provider: 'GOOGLE' | 'GITHUB' | 'META', providerUserId: string): Promise<User | null>;
  createUser(
    email: string,
    passwordHash: string,
    firstName?: string,
    lastName?: string,
    tenantId?: string,
  ): Promise<User>;
  upsertSocialAccount(
    userId: string,
    provider: 'GOOGLE' | 'GITHUB' | 'META',
    providerUserId: string,
    email?: string,
  ): Promise<void>;
  updateFailedAttempts(userId: string, attempts: number): Promise<void>;
  lockAccount(userId: string, until: Date): Promise<void>;
  unlockAccount(userId: string): Promise<void>;
  saveRefreshToken(userId: string, token: string, expiresAt: Date, sessionId?: string): Promise<string>;
  findRefreshToken(tokenId: string): Promise<{ userId: string; expiresAt: Date; revokedAt: Date | null } | null>;
  revokeRefreshToken(tokenId: string): Promise<void>;
  updateLastLogin(userId: string): Promise<void>;
  createSession(userId: string, metadata: { deviceName?: string; userAgent?: string; ipHash?: string }): Promise<string>;
  listSessionsByUserId(userId: string): Promise<SessionRecord[]>;
  revokeSession(userId: string, sessionId: string): Promise<void>;
  setMfaSecret(userId: string, secret: string): Promise<void>;
  setMfaEnabled(userId: string, enabled: boolean): Promise<void>;
  getTenantPolicyByTenantId(tenantId: string): Promise<TenantPolicyRecord | null>;
  createDefaultTenantIfMissing(tenantId: string): Promise<void>;
  exportUserData(userId: string): Promise<GdprExportRecord | null>;
  requestGdprAction(userId: string, type: 'EXPORT' | 'DELETE'): Promise<void>;
  deleteUserData(userId: string): Promise<void>;
}
