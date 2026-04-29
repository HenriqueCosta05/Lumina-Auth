import {
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
} from '../../infrastructure/utils/errors';
import { t } from '../../infrastructure/internationalization/i18n';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '../../infrastructure/utils/jwt';
import { comparePasswords, hashPassword } from '../../infrastructure/utils/password';
import { buildOtpAuthUri, generateTotpSecret, verifyTotpCode } from '../../infrastructure/utils/mfa';
import { verifyProviderIdToken } from '../../infrastructure/utils/social-token';
import type {
  AuthResponseDto,
  GdprExportDto,
  LoginUserBodyDto,
  MfaSetupDto,
  RegisterUserBodyDto,
  SessionContextDto,
  SessionDto,
  SocialLoginBodyDto,
  UserDto,
} from '../../interfaces/dtos/auth.dto';
import type { IAuthRepository } from '../../interfaces/repositories/auth.repository.interface';

export interface IAuthService {
  register(registerDto: RegisterUserBodyDto, sessionContext?: SessionContextDto, tenantId?: string): Promise<AuthResponseDto>;
  login(loginDto: LoginUserBodyDto, sessionContext?: SessionContextDto, tenantId?: string): Promise<AuthResponseDto>;
  socialLogin(payload: SocialLoginBodyDto, sessionContext?: SessionContextDto, tenantId?: string): Promise<AuthResponseDto>;
  refreshToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }>;
  logout(refreshToken: string): Promise<void>;
  getUserProfile(userId: string): Promise<UserDto>;
  setupMfa(userId: string): Promise<MfaSetupDto>;
  enableMfa(userId: string, code: string): Promise<void>;
  disableMfa(userId: string, code: string): Promise<void>;
  listSessions(userId: string): Promise<SessionDto[]>;
  revokeSession(userId: string, sessionId: string): Promise<void>;
  exportGdprData(userId: string): Promise<GdprExportDto>;
  deleteGdprData(userId: string): Promise<void>;
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

function toSessionDto(session: {
  id: string;
  deviceName: string | null;
  userAgent: string | null;
  ipHash: string | null;
  lastSeenAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}): SessionDto {
  return {
    id: session.id,
    deviceName: session.deviceName,
    userAgent: session.userAgent,
    ipHash: session.ipHash,
    lastSeenAt: session.lastSeenAt?.toISOString() ?? null,
    revokedAt: session.revokedAt?.toISOString() ?? null,
    createdAt: session.createdAt.toISOString(),
  };
}

export class AuthService implements IAuthService {
  constructor(private readonly authRepository: IAuthRepository) {}

  private async ensureBootstrappedTenant(tenantId?: string): Promise<void> {
    if (!tenantId) {
      return;
    }

    const policy = await this.authRepository.getTenantPolicyByTenantId(tenantId);

    if (!policy) {
      throw new ForbiddenError(t('auth.tenant.notBootstrapped', 'Tenant is not bootstrapped for authentication'));
    }
  }

  private async ensurePolicyAllowsEmailPassword(tenantId?: string): Promise<void> {
    if (!tenantId) {
      return;
    }

    const policy = await this.authRepository.getTenantPolicyByTenantId(tenantId);

    if (!policy) {
      throw new ForbiddenError(t('auth.tenant.notBootstrapped', 'Tenant is not bootstrapped for authentication'));
    }

    if (policy && !policy.allowEmailPassword) {
      throw new ForbiddenError(t('auth.tenant.emailPasswordDisabled', 'Email/password authentication is disabled for this tenant'));
    }
  }

  private async ensurePolicyAllowsSocial(tenantId?: string): Promise<void> {
    if (!tenantId) {
      return;
    }

    const policy = await this.authRepository.getTenantPolicyByTenantId(tenantId);

    if (!policy) {
      throw new ForbiddenError(t('auth.tenant.notBootstrapped', 'Tenant is not bootstrapped for authentication'));
    }

    if (policy && !policy.allowSocialLogin) {
      throw new ForbiddenError(t('auth.tenant.socialDisabled', 'Social authentication is disabled for this tenant'));
    }
  }

  private async issueUserTokens(
    user: {
      id: string;
      email: string;
      role: 'USER' | 'ADMIN';
      tenantId: string | null;
      firstName: string | null;
      lastName: string | null;
    },
    sessionContext?: SessionContextDto,
  ): Promise<AuthResponseDto> {
    const sessionId = await this.authRepository.createSession(user.id, {
      deviceName: sessionContext?.deviceName,
      userAgent: sessionContext?.userAgent,
      ipHash: sessionContext?.ipHash,
    });

    const accessToken = generateAccessToken(user.id, user.email, user.role, user.tenantId ?? undefined);
    const refreshTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const refreshTokenId = await this.authRepository.saveRefreshToken(
      user.id,
      '',
      refreshTokenExpiresAt,
      sessionId,
    );
    const refreshToken = generateRefreshToken(user.id, refreshTokenId, sessionId);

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

  async register(
    registerDto: RegisterUserBodyDto,
    sessionContext?: SessionContextDto,
    tenantId?: string,
  ): Promise<AuthResponseDto> {
    if (process.env.NODE_ENV === 'production' && !tenantId) {
      throw new ForbiddenError(t('auth.tenant.registrationRequiresTenant', 'Tenant context is required for registration in production'));
    }

    await this.ensureBootstrappedTenant(tenantId);
    await this.ensurePolicyAllowsEmailPassword(tenantId);

    const existingUser = await this.authRepository.findUserByEmail(registerDto.email);
    if (existingUser) {
      throw new ConflictError(t('auth.register.emailAlreadyExists', 'Email is already registered'));
    }

    const passwordHash = await hashPassword(registerDto.password);
    const user = await this.authRepository.createUser(
      registerDto.email,
      passwordHash,
      registerDto.firstName,
      registerDto.lastName,
      tenantId,
    );

    await this.authRepository.updateLastLogin(user.id);

    return this.issueUserTokens(user, sessionContext);
  }

  async login(
    loginDto: LoginUserBodyDto,
    sessionContext?: SessionContextDto,
    tenantId?: string,
  ): Promise<AuthResponseDto> {
    await this.ensurePolicyAllowsEmailPassword(tenantId);

    const user = await this.authRepository.findUserByEmail(loginDto.email);

    if (!user) {
      throw new UnauthorizedError(t('auth.login.accountNotFound', 'User not found'));
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new UnauthorizedError(t('auth.login.accountLocked', 'Account is temporarily locked'));
    }

    if (user.lockedUntil && user.lockedUntil <= new Date()) {
      await this.authRepository.unlockAccount(user.id);
    }

    const isPasswordValid = await comparePasswords(loginDto.password, user.passwordHash);

    if (!isPasswordValid) {
      const newFailedAttempts = user.failedAttempts + 1;
      await this.authRepository.updateFailedAttempts(user.id, newFailedAttempts);

      if (newFailedAttempts >= MAX_FAILED_ATTEMPTS) {
        const lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
        await this.authRepository.lockAccount(user.id, lockUntil);
        throw new UnauthorizedError(t('auth.login.accountLocked', 'Account is temporarily locked'));
      }

      throw new UnauthorizedError(t('auth.login.invalidCredentials', 'Invalid email or password'));
    }

    if (user.failedAttempts > 0) {
      await this.authRepository.updateFailedAttempts(user.id, 0);
    }

    if (user.mfaEnabled) {
      if (!user.mfaSecret || !loginDto.mfaCode || !verifyTotpCode(user.mfaSecret, loginDto.mfaCode)) {
        throw new UnauthorizedError(t('auth.mfa.required', 'MFA code is required or invalid'));
      }
    }

    if (tenantId && user.tenantId !== tenantId) {
      throw new ForbiddenError(t('auth.tenant.crossTenantDenied', 'User does not belong to this tenant'));
    }

    await this.authRepository.updateLastLogin(user.id);

    return this.issueUserTokens(user, sessionContext);
  }

  async socialLogin(
    payload: SocialLoginBodyDto,
    sessionContext?: SessionContextDto,
    tenantId?: string,
  ): Promise<AuthResponseDto> {
    await this.ensurePolicyAllowsSocial(tenantId);

    const identity = verifyProviderIdToken(payload.provider, payload.idToken);
    let user = await this.authRepository.findUserByProviderAccount(identity.provider, identity.providerUserId);

    if (!user) {
      user = await this.authRepository.findUserByEmail(identity.email);

      if (!user) {
        const randomPassword = await hashPassword(`social:${identity.provider}:${identity.providerUserId}`);
        user = await this.authRepository.createUser(
          identity.email,
          randomPassword,
          identity.firstName,
          identity.lastName,
          tenantId,
        );
      }

      await this.authRepository.upsertSocialAccount(
        user.id,
        identity.provider,
        identity.providerUserId,
        identity.email,
      );
    }

    if (tenantId && user.tenantId !== tenantId) {
      throw new ForbiddenError(t('auth.tenant.crossTenantDenied', 'User does not belong to this tenant'));
    }

    if (user.mfaEnabled) {
      if (!user.mfaSecret || !payload.mfaCode || !verifyTotpCode(user.mfaSecret, payload.mfaCode)) {
        throw new UnauthorizedError(t('auth.mfa.required', 'MFA code is required or invalid'));
      }
    }

    await this.authRepository.updateLastLogin(user.id);

    return this.issueUserTokens(user, sessionContext);
  }

  async refreshToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    try {
      const payload = verifyRefreshToken(refreshToken);
      const tokenData = await this.authRepository.findRefreshToken(payload.tokenId);

      if (!tokenData || tokenData.revokedAt || tokenData.expiresAt < new Date()) {
        throw new UnauthorizedError(t('auth.token.invalidToken', 'Invalid or expired token'));
      }

      const user = await this.authRepository.findUserById(payload.userId);
      if (!user) {
        throw new UnauthorizedError(t('auth.login.accountNotFound', 'User not found'));
      }

      await this.authRepository.revokeRefreshToken(payload.tokenId);

      const newAccessToken = generateAccessToken(user.id, user.email, user.role, user.tenantId ?? undefined);
      const newRefreshTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const newRefreshTokenId = await this.authRepository.saveRefreshToken(
        user.id,
        '',
        newRefreshTokenExpiresAt,
        payload.sessionId,
      );
      const newRefreshToken = generateRefreshToken(user.id, newRefreshTokenId, payload.sessionId);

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

  async logout(refreshToken: string): Promise<void> {
    try {
      const payload = verifyRefreshToken(refreshToken);
      await this.authRepository.revokeRefreshToken(payload.tokenId);
      if (payload.sessionId) {
        await this.authRepository.revokeSession(payload.userId, payload.sessionId);
      }
    } catch {
      throw new UnauthorizedError(t('auth.token.invalidToken', 'Invalid or expired token'));
    }
  }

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
      role: user.role,
      tenantId: user.tenantId,
      mfaEnabled: user.mfaEnabled,
    };
  }

  async setupMfa(userId: string): Promise<MfaSetupDto> {
    const user = await this.authRepository.findUserById(userId);
    if (!user) {
      throw new UnauthorizedError(t('auth.login.accountNotFound', 'User not found'));
    }

    const secret = generateTotpSecret();
    await this.authRepository.setMfaSecret(userId, secret);

    return {
      secret,
      otpauthUri: buildOtpAuthUri(user.email, secret),
    };
  }

  async enableMfa(userId: string, code: string): Promise<void> {
    const user = await this.authRepository.findUserById(userId);
    if (!user || !user.mfaSecret) {
      throw new UnauthorizedError(t('auth.mfa.notConfigured', 'MFA is not configured'));
    }

    if (!verifyTotpCode(user.mfaSecret, code)) {
      throw new UnauthorizedError(t('auth.mfa.invalidCode', 'Invalid MFA code'));
    }

    await this.authRepository.setMfaEnabled(userId, true);
  }

  async disableMfa(userId: string, code: string): Promise<void> {
    const user = await this.authRepository.findUserById(userId);
    if (!user || !user.mfaSecret) {
      throw new UnauthorizedError(t('auth.mfa.notConfigured', 'MFA is not configured'));
    }

    if (!verifyTotpCode(user.mfaSecret, code)) {
      throw new UnauthorizedError(t('auth.mfa.invalidCode', 'Invalid MFA code'));
    }

    await this.authRepository.setMfaEnabled(userId, false);
  }

  async listSessions(userId: string): Promise<SessionDto[]> {
    const sessions = await this.authRepository.listSessionsByUserId(userId);
    return sessions.map(toSessionDto);
  }

  async revokeSession(userId: string, sessionId: string): Promise<void> {
    await this.authRepository.revokeSession(userId, sessionId);
  }

  async exportGdprData(userId: string): Promise<GdprExportDto> {
    const data = await this.authRepository.exportUserData(userId);

    if (!data) {
      throw new UnauthorizedError(t('auth.login.accountNotFound', 'User not found'));
    }

    await this.authRepository.requestGdprAction(userId, 'EXPORT');

    return {
      user: {
        id: data.user.id,
        email: data.user.email,
        firstName: data.user.firstName,
        lastName: data.user.lastName,
        isActive: data.user.isActive,
        role: data.user.role,
        tenantId: data.user.tenantId,
        mfaEnabled: data.user.mfaEnabled,
      },
      sessions: data.sessions.map(toSessionDto),
      socialAccounts: data.socialAccounts.map(account => ({
        provider: account.provider,
        email: account.email,
        createdAt: account.createdAt.toISOString(),
      })),
      apiKeys: data.apiKeys.map(apiKey => ({
        id: apiKey.id,
        name: apiKey.name,
        createdAt: apiKey.createdAt.toISOString(),
        revokedAt: apiKey.revokedAt?.toISOString() ?? null,
      })),
    };
  }

  async deleteGdprData(userId: string): Promise<void> {
    await this.authRepository.requestGdprAction(userId, 'DELETE');
    await this.authRepository.deleteUserData(userId);
  }
}
