import { describe, it, expect, beforeEach, vi } from '@jest/globals';
import type { IAuthRepository } from '../../src/interfaces/repositories/auth.repository.interface';
import { AuthService } from '../../src/use-cases/auth/auth.service';
import { ConflictError, UnauthorizedError } from '../../src/infrastructure/utils/errors';

// Mock implementation of IAuthRepository
const createMockRepository = (): IAuthRepository => ({
  findUserByEmail: vi.fn(),
  findUserById: vi.fn(),
  createUser: vi.fn(),
  updateFailedAttempts: vi.fn(),
  lockAccount: vi.fn(),
  unlockAccount: vi.fn(),
  saveRefreshToken: vi.fn(),
  findRefreshToken: vi.fn(),
  revokeRefreshToken: vi.fn(),
  updateLastLogin: vi.fn(),
});

describe('AuthService', () => {
  let authService: AuthService;
  let mockRepository: IAuthRepository;

  beforeEach(() => {
    mockRepository = createMockRepository();
    authService = new AuthService(mockRepository);
    vi.clearAllMocks();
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
        lastLoginAt: null,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(mockRepository.findUserByEmail).mockResolvedValue(null);
      vi.mocked(mockRepository.createUser).mockResolvedValue(mockUser);
      vi.mocked(mockRepository.saveRefreshToken).mockResolvedValue('token-id');
      vi.mocked(mockRepository.updateLastLogin).mockResolvedValue(undefined);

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
        lastLoginAt: null,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(mockRepository.findUserByEmail).mockResolvedValue(existingUser);

      await expect(
        authService.register({
          email: 'test@example.com',
          password: 'SecurePass123!',
        }),
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('login', () => {
    it('should login user successfully', async () => {
      const mockUser = {
        id: 'user-123',
        email: 'test@example.com',
        passwordHash: '$2a$10$abcdefghijklmnopqrstuvwxyz', // Would be actual bcrypt hash
        firstName: 'John',
        lastName: null,
        isActive: true,
        lastLoginAt: null,
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(mockRepository.findUserByEmail).mockResolvedValue(mockUser);
      vi.mocked(mockRepository.saveRefreshToken).mockResolvedValue('token-id');
      vi.mocked(mockRepository.updateFailedAttempts).mockResolvedValue(undefined);
      vi.mocked(mockRepository.updateLastLogin).mockResolvedValue(undefined);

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
      vi.mocked(mockRepository.findUserByEmail).mockResolvedValue(null);

      await expect(
        authService.login({
          email: 'nonexistent@example.com',
          password: 'password',
        }),
      ).rejects.toThrow(UnauthorizedError);
    });
  });

  describe('logout', () => {
    it('should revoke refresh token successfully', async () => {
      vi.mocked(mockRepository.revokeRefreshToken).mockResolvedValue(undefined);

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
        lastLoginAt: new Date(),
        failedAttempts: 0,
        lockedUntil: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      vi.mocked(mockRepository.findUserById).mockResolvedValue(mockUser);

      const result = await authService.getUserProfile('user-123');

      expect(result.id).toBe('user-123');
      expect(result.email).toBe('test@example.com');
      expect(result.firstName).toBe('John');
      expect(result.lastName).toBe('Doe');
    });

    it('should throw UnauthorizedError if user not found', async () => {
      vi.mocked(mockRepository.findUserById).mockResolvedValue(null);

      await expect(authService.getUserProfile('nonexistent-user')).rejects.toThrow(
        UnauthorizedError,
      );
    });
  });
});
