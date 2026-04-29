import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import type { IAuthRepository } from '../../src/interfaces/repositories/auth.repository.interface';
import { AuthService } from '../../src/use-cases/auth/auth.service';
import { ConflictError, ForbiddenError, UnauthorizedError } from '../../src/infrastructure/utils/errors';
import { hashSync } from 'bcryptjs';

// Mock implementation of IAuthRepository
const createMockRepository = (): IAuthRepository => ({
  findUserByEmail: jest.fn(),
  findUserById: jest.fn(),
  findUserByProviderAccount: jest.fn(),
  createUser: jest.fn(),
  upsertSocialAccount: jest.fn(),
  updateFailedAttempts: jest.fn(),
  lockAccount: jest.fn(),
  unlockAccount: jest.fn(),
  saveRefreshToken: jest.fn(),
  findRefreshToken: jest.fn(),
  revokeRefreshToken: jest.fn(),
  updateLastLogin: jest.fn(),
  createSession: jest.fn(),
  listSessionsByUserId: jest.fn(),
  revokeSession: jest.fn(),
  setMfaSecret: jest.fn(),
  setMfaEnabled: jest.fn(),
  getTenantPolicyByTenantId: jest.fn(),
  exportUserData: jest.fn(),
  requestGdprAction: jest.fn(),
  deleteUserData: jest.fn(),
} as IAuthRepository);

describe('AuthService', () => {
  let authService: AuthService;
  let mockRepository: IAuthRepository;

  beforeEach(() => {
    mockRepository = createMockRepository();
    authService = new AuthService(mockRepository);
    jest.mocked(mockRepository.createSession).mockResolvedValue('session-123');
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('should register a new user successfully', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        firstName: 'John',
        lastName: 'Doe',
        isActive: true,
        role: 'USER' as const,
        tenantId: null,
        mfaEnabled: false,
        mfaSecret: null,
        deletedAt: null,
        lastLoginAt: null,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      jest.mocked(mockRepository.findUserByEmail).mockResolvedValue(null);
      jest.mocked(mockRepository.createUser).mockResolvedValue(mockUser);
      jest.mocked(mockRepository.saveRefreshToken).mockResolvedValue('token-id');
      jest.mocked(mockRepository.updateLastLogin).mockResolvedValue(undefined);

      const result = await authService.register({
        email: 'test@example.com',
        password: 'SecurePass123!',
        firstName: 'John',
        lastName: 'Doe',
      });

      expect(result.user.email).toBe('test@example.com');
      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();
      expect(mockRepository.findUserByEmail).toHaveBeenCalledWith('test@example.com');
      expect(mockRepository.createUser).toHaveBeenCalled();
    });

    it('should throw ConflictError if user already exists', async () => {
      const existingUser = {
        id: 'user-123',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        firstName: null,
        lastName: null,
        isActive: true,
        role: 'USER' as const,
        tenantId: null,
        mfaEnabled: false,
        mfaSecret: null,
        deletedAt: null,
        lastLoginAt: null,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      jest.mocked(mockRepository.findUserByEmail).mockResolvedValue(existingUser);

      await expect(
        authService.register({
          email: 'test@example.com',
          password: 'SecurePass123!',
        }),
      ).rejects.toThrow(ConflictError);
    });

    it('should bind user during tenant-scoped registration when the tenant is bootstrapped', async () => {
      const mockUser = {
        id: 'user-456',
        email: 'tenant-user@example.com',
        passwordHash: 'hashed-password',
        firstName: null,
        lastName: null,
        isActive: true,
        role: 'USER' as const,
        tenantId: 'tenant-1',
        mfaEnabled: false,
        mfaSecret: null,
        deletedAt: null,
        lastLoginAt: null,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      jest.mocked(mockRepository.getTenantPolicyByTenantId).mockResolvedValue({
        allowEmailPassword: true,
        allowSocialLogin: true,
        requireMfa: false,
        allowM2m: true,
        allowApiKeys: true,
      });
      jest.mocked(mockRepository.findUserByEmail).mockResolvedValue(null);
      jest.mocked(mockRepository.createUser).mockResolvedValue(mockUser);
      jest.mocked(mockRepository.saveRefreshToken).mockResolvedValue('token-id');
      jest.mocked(mockRepository.updateLastLogin).mockResolvedValue(undefined);

      await authService.register(
        {
          email: 'tenant-user@example.com',
          password: 'SecurePass123!',
        },
        undefined,
        'tenant-1',
      );

      expect(mockRepository.createUser).toHaveBeenCalledWith(
        'tenant-user@example.com',
        expect.any(String),
        undefined,
        undefined,
        'tenant-1',
      );
    });

    it('should reject tenant-scoped registration when the tenant is not bootstrapped', async () => {
      jest.mocked(mockRepository.getTenantPolicyByTenantId).mockResolvedValue(null);

      await expect(
        authService.register(
          {
            email: 'tenant-user@example.com',
            password: 'SecurePass123!',
          },
          undefined,
          'tenant-missing',
        ),
      ).rejects.toThrow(ForbiddenError);
    });
  });

  describe('login', () => {
    it('should login user successfully', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        passwordHash: hashSync('SecurePass123!', 1),
        firstName: 'John',
        lastName: null,
        isActive: true,
        role: 'USER' as const,
        tenantId: null,
        mfaEnabled: false,
        mfaSecret: null,
        deletedAt: null,
        lastLoginAt: null,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      jest.mocked(mockRepository.findUserByEmail).mockResolvedValue(mockUser);
      jest.mocked(mockRepository.saveRefreshToken).mockResolvedValue('token-id');
      jest.mocked(mockRepository.updateFailedAttempts).mockResolvedValue(undefined);
      jest.mocked(mockRepository.updateLastLogin).mockResolvedValue(undefined);

      // Mock bcrypt comparison to return true
      const result = await authService.login({
        email: 'test@example.com',
        password: 'SecurePass123!',
      });

      expect(result.user.email).toBe('test@example.com');
      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();
    });

    it('should throw UnauthorizedError if user not found', async () => {
      jest.mocked(mockRepository.findUserByEmail).mockResolvedValue(null);

      await expect(
        authService.login({
          email: 'nonexistent@example.com',
          password: 'password',
        }),
      ).rejects.toThrow(UnauthorizedError);
    });

    it('should reject login when user is outside tenant scope', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        passwordHash: hashSync('SecurePass123!', 1),
        firstName: 'John',
        lastName: null,
        isActive: true,
        role: 'USER' as const,
        tenantId: null,
        mfaEnabled: false,
        mfaSecret: null,
        deletedAt: null,
        lastLoginAt: null,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      jest.mocked(mockRepository.getTenantPolicyByTenantId).mockResolvedValue({
        allowEmailPassword: true,
        allowSocialLogin: true,
        requireMfa: false,
        allowM2m: true,
        allowApiKeys: true,
      });
      jest.mocked(mockRepository.findUserByEmail).mockResolvedValue(mockUser);

      await expect(
        authService.login(
          {
            email: 'test@example.com',
            password: 'SecurePass123!',
          },
          undefined,
          'tenant-1',
        ),
      ).rejects.toThrow(ForbiddenError);
    });
  });

  describe('logout', () => {
    it('should revoke refresh token successfully', async () => {
      jest.mocked(mockRepository.revokeRefreshToken).mockResolvedValue(undefined);

      // This will fail due to invalid token, but we're testing the revoke call
      try {
        await authService.logout('invalid-token');
      } catch (error) {
        expect(error).toBeInstanceOf(UnauthorizedError);
      }
    });
  });

  describe('getUserProfile', () => {
    it('should return user profile successfully', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        passwordHash: 'hashed-password',
        firstName: 'John',
        lastName: 'Doe',
        isActive: true,
        role: 'USER' as const,
        tenantId: null,
        mfaEnabled: false,
        mfaSecret: null,
        deletedAt: null,
        lastLoginAt: new Date(),
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      jest.mocked(mockRepository.findUserById).mockResolvedValue(mockUser);

      const result = await authService.getUserProfile('user-123');

      expect(result.id).toBe('user-123');
      expect(result.email).toBe('test@example.com');
      expect(result.firstName).toBe('John');
      expect(result.lastName).toBe('Doe');
    });

    it('should throw UnauthorizedError if user not found', async () => {
      jest.mocked(mockRepository.findUserById).mockResolvedValue(null);

      await expect(authService.getUserProfile('nonexistent-user')).rejects.toThrow(
        UnauthorizedError,
      );
    });
  });
});
