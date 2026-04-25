import type { User } from '../../generated/prisma/client';

export interface IAuthRepository {
  findUserByEmail(email: string): Promise<User | null>;
  findUserById(id: string): Promise<User | null>;
  createUser(email: string, passwordHash: string, firstName?: string, lastName?: string): Promise<User>;
  updateFailedAttempts(userId: string, attempts: number): Promise<void>;
  lockAccount(userId: string, until: Date): Promise<void>;
  unlockAccount(userId: string): Promise<void>;
  saveRefreshToken(userId: string, token: string, expiresAt: Date): Promise<string>;
  findRefreshToken(tokenId: string): Promise<{ userId: string; expiresAt: Date; revokedAt: Date | null } | null>;
  revokeRefreshToken(tokenId: string): Promise<void>;
  updateLastLogin(userId: string): Promise<void>;
}
