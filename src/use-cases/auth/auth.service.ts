import type { IAuthRepository } from '../../interfaces/repositories/auth.repository.interface';
import { hashPassword, comparePasswords } from '../../infrastructure/utils/password';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../../infrastructure/utils/jwt';
import { t } from '../../infrastructure/internationalization/i18n';
import {
  UnauthorizedError,
  ConflictError,
} from '../../infrastructure/utils/errors';
import type { RegisterUserBodyDto, LoginUserBodyDto, AuthResponseDto, UserDto } from '../../interfaces/dtos/auth.dto';

export interface IAuthService {
  register(registerDto: RegisterUserBodyDto): Promise<AuthResponseDto>;
  login(loginDto: LoginUserBodyDto): Promise<AuthResponseDto>;
  refreshToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }>;
  logout(refreshToken: string): Promise<void>;
  getUserProfile(userId: string): Promise<UserDto>;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000; // 15 minutes

export class AuthService implements IAuthService {
  constructor(private readonly authRepository: IAuthRepository) {}

  /**
   * Register a new user with email and password
   */
  async register(registerDto: RegisterUserBodyDto): Promise<AuthResponseDto> {
    // Check if user already exists
    const existingUser = await this.authRepository.findUserByEmail(registerDto.email);
    if (existingUser) {
      throw new ConflictError(t('auth.register.emailAlreadyExists', 'Email is already registered'));
    }

    // Hash password
    const passwordHash = await hashPassword(registerDto.password);

    // Create user
    const user = await this.authRepository.createUser(
      registerDto.email,
      passwordHash,
      registerDto.firstName,
      registerDto.lastName,
    );

    // Update last login
    await this.authRepository.updateLastLogin(user.id);

    // Generate tokens
    const accessToken = generateAccessToken(user.id, user.email);
    const refreshTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
    const refreshToken = generateRefreshToken(
      user.id,
      await this.authRepository.saveRefreshToken(user.id, '', refreshTokenExpiresAt),
    );

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
    };
  }

  /**
   * Login user with email and password
   */
  async login(loginDto: LoginUserBodyDto): Promise<AuthResponseDto> {
    const user = await this.authRepository.findUserByEmail(loginDto.email);

    if (!user) {
      throw new UnauthorizedError(t('auth.login.accountNotFound', 'User not found'));
    }

    // Check if account is locked
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new UnauthorizedError(t('auth.login.accountLocked', 'Account is temporarily locked'));
    }

    // Unlock account if lock period has expired
    if (user.lockedUntil && user.lockedUntil <= new Date()) {
      await this.authRepository.unlockAccount(user.id);
    }

    // Verify password
    const isPasswordValid = await comparePasswords(loginDto.password, user.passwordHash);

    if (!isPasswordValid) {
      // Increment failed attempts
      const newFailedAttempts = user.failedAttempts + 1;
      await this.authRepository.updateFailedAttempts(user.id, newFailedAttempts);

      // Lock account if max attempts reached
      if (newFailedAttempts >= MAX_FAILED_ATTEMPTS) {
        const lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
        await this.authRepository.lockAccount(user.id, lockUntil);
        throw new UnauthorizedError(t('auth.login.accountLocked', 'Account is temporarily locked'));
      }

      throw new UnauthorizedError(t('auth.login.invalidCredentials', 'Invalid email or password'));
    }

    // Reset failed attempts on successful login
    if (user.failedAttempts > 0) {
      await this.authRepository.updateFailedAttempts(user.id, 0);
    }

    // Update last login
    await this.authRepository.updateLastLogin(user.id);

    // Generate tokens
    const accessToken = generateAccessToken(user.id, user.email);
    const refreshTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
    const refreshTokenId = await this.authRepository.saveRefreshToken(
      user.id,
      '',
      refreshTokenExpiresAt,
    );
    const refreshToken = generateRefreshToken(user.id, refreshTokenId);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
    };
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    try {
      const payload = verifyRefreshToken(refreshToken);

      // Verify token exists and is not revoked
      const tokenData = await this.authRepository.findRefreshToken(payload.tokenId);

      if (!tokenData) {
        throw new UnauthorizedError(t('auth.token.invalidToken', 'Invalid or expired token'));
      }

      if (tokenData.revokedAt) {
        throw new UnauthorizedError(t('auth.token.tokenRevoked', 'Token has been revoked'));
      }

      if (tokenData.expiresAt < new Date()) {
        throw new UnauthorizedError(t('auth.token.invalidToken', 'Invalid or expired token'));
      }

      // Get user
      const user = await this.authRepository.findUserById(payload.userId);
      if (!user) {
        throw new UnauthorizedError(t('auth.login.accountNotFound', 'User not found'));
      }

      // Revoke old refresh token
      await this.authRepository.revokeRefreshToken(payload.tokenId);

      // Generate new tokens
      const newAccessToken = generateAccessToken(user.id, user.email);
      const newRefreshTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
      const newRefreshTokenId = await this.authRepository.saveRefreshToken(
        user.id,
        '',
        newRefreshTokenExpiresAt,
      );
      const newRefreshToken = generateRefreshToken(user.id, newRefreshTokenId);

      return {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      };
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        throw error;
      }
      throw new UnauthorizedError(t('auth.token.invalidToken', 'Invalid or expired token'));
    }
  }

  /**
   * Logout by revoking refresh token
   */
  async logout(refreshToken: string): Promise<void> {
    try {
      const payload = verifyRefreshToken(refreshToken);
      await this.authRepository.revokeRefreshToken(payload.tokenId);
    } catch {
      // Token might already be invalid, that's okay
      throw new UnauthorizedError(t('auth.token.invalidToken', 'Invalid or expired token'));
    }
  }

  /**
   * Get user profile
   */
  async getUserProfile(userId: string): Promise<UserDto> {
    const user = await this.authRepository.findUserById(userId);
    if (!user) {
      throw new UnauthorizedError(t('auth.login.accountNotFound', 'User not found'));
    }

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      isActive: user.isActive,
    };
  }
}
