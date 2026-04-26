import type { Request, Response } from 'express';
import type { IAuthService } from '../../use-cases/auth/auth.service';
import {
  LoginUserBodySchema,
  LogoutBodySchema,
  MfaDisableBodySchema,
  MfaEnableBodySchema,
  RefreshTokenBodySchema,
  RegisterUserBodySchema,
  SessionIdParamsSchema,
  SocialLoginBodySchema,
} from '../../interfaces/dtos/auth.dto';
import { ValidationError, UnauthorizedError } from '../../infrastructure/utils/errors';
import { t } from '../../infrastructure/internationalization/i18n';
import { createHash } from 'node:crypto';

export class AuthController {
  constructor(private readonly authService: IAuthService) {}

  private getSessionContext(req: Request) {
    const forwardedFor = req.headers['x-forwarded-for'];
    const rawIp =
      typeof forwardedFor === 'string'
        ? forwardedFor.split(',')[0]?.trim()
        : req.ip ?? undefined;

    return {
      deviceName: typeof req.headers['x-device-name'] === 'string' ? req.headers['x-device-name'] : undefined,
      userAgent: req.headers['user-agent'],
      ipHash: rawIp ? createHash('sha256').update(rawIp).digest('hex') : undefined,
    };
  }

  /**
   * POST /auth/register
   * Register a new user
   */
  async register(req: Request, res: Response): Promise<void> {
    const validation = RegisterUserBodySchema.safeParse(req.body);

    if (!validation.success) {
      throw new ValidationError(
        t('auth.errors.validationError', 'Validation error'),
        validation.error.issues,
      );
    }

    const result = await this.authService.register(validation.data, this.getSessionContext(req), req.tenantId);

    res.status(201).json({
      data: result,
    });
  }

  /**
   * POST /auth/login
   * Login user with email and password
   */
  async login(req: Request, res: Response): Promise<void> {
    const validation = LoginUserBodySchema.safeParse(req.body);

    if (!validation.success) {
      throw new ValidationError(
        t('auth.errors.validationError', 'Validation error'),
        validation.error.issues,
      );
    }

    const result = await this.authService.login(validation.data, this.getSessionContext(req), req.tenantId);

    res.status(200).json({
      data: result,
    });
  }

  async socialLogin(req: Request, res: Response): Promise<void> {
    const validation = SocialLoginBodySchema.safeParse(req.body);

    if (!validation.success) {
      throw new ValidationError(
        t('auth.errors.validationError', 'Validation error'),
        validation.error.issues,
      );
    }

    const result = await this.authService.socialLogin(validation.data, this.getSessionContext(req), req.tenantId);

    res.status(200).json({
      data: result,
    });
  }

  /**
   * POST /auth/refresh
   * Refresh access token
   */
  async refresh(req: Request, res: Response): Promise<void> {
    const validation = RefreshTokenBodySchema.safeParse(req.body);

    if (!validation.success) {
      throw new ValidationError(
        t('auth.errors.validationError', 'Validation error'),
        validation.error.issues,
      );
    }

    const result = await this.authService.refreshToken(validation.data.refreshToken);

    res.status(200).json({
      data: result,
    });
  }

  /**
   * POST /auth/logout
   * Logout user by revoking refresh token
   */
  async logout(req: Request, res: Response): Promise<void> {
    const validation = LogoutBodySchema.safeParse(req.body);

    if (!validation.success) {
      throw new ValidationError(
        t('auth.errors.validationError', 'Validation error'),
        validation.error.issues,
      );
    }

    await this.authService.logout(validation.data.refreshToken);

    res.status(200).json({
      data: { message: t('auth.logout.success', 'Logged out successfully') },
    });
  }

  /**
   * GET /auth/me
   * Get current user profile
   */
  async getProfile(req: Request, res: Response): Promise<void> {
    if (!req.userId) {
      throw new UnauthorizedError();
    }

    const user = await this.authService.getUserProfile(req.userId);

    res.status(200).json({
      data: user,
    });
  }

  async setupMfa(req: Request, res: Response): Promise<void> {
    if (!req.userId) {
      throw new UnauthorizedError();
    }

    const result = await this.authService.setupMfa(req.userId);

    res.status(200).json({
      data: result,
    });
  }

  async enableMfa(req: Request, res: Response): Promise<void> {
    if (!req.userId) {
      throw new UnauthorizedError();
    }

    const validation = MfaEnableBodySchema.safeParse(req.body);

    if (!validation.success) {
      throw new ValidationError(
        t('auth.errors.validationError', 'Validation error'),
        validation.error.issues,
      );
    }

    await this.authService.enableMfa(req.userId, validation.data.code);

    res.status(200).json({
      data: {
        message: t('auth.mfa.enabled', 'MFA enabled successfully'),
      },
    });
  }

  async disableMfa(req: Request, res: Response): Promise<void> {
    if (!req.userId) {
      throw new UnauthorizedError();
    }

    const validation = MfaDisableBodySchema.safeParse(req.body);

    if (!validation.success) {
      throw new ValidationError(
        t('auth.errors.validationError', 'Validation error'),
        validation.error.issues,
      );
    }

    await this.authService.disableMfa(req.userId, validation.data.code);

    res.status(200).json({
      data: {
        message: t('auth.mfa.disabled', 'MFA disabled successfully'),
      },
    });
  }

  async listSessions(req: Request, res: Response): Promise<void> {
    if (!req.userId) {
      throw new UnauthorizedError();
    }

    const sessions = await this.authService.listSessions(req.userId);

    res.status(200).json({
      data: sessions,
    });
  }

  async revokeSession(req: Request, res: Response): Promise<void> {
    if (!req.userId) {
      throw new UnauthorizedError();
    }

    const validation = SessionIdParamsSchema.safeParse(req.params);

    if (!validation.success) {
      throw new ValidationError(
        t('auth.errors.validationError', 'Validation error'),
        validation.error.issues,
      );
    }

    await this.authService.revokeSession(req.userId, validation.data.id);

    res.status(200).json({
      data: {
        message: t('auth.sessions.revoked', 'Session revoked successfully'),
      },
    });
  }

  async exportGdprData(req: Request, res: Response): Promise<void> {
    if (!req.userId) {
      throw new UnauthorizedError();
    }

    const data = await this.authService.exportGdprData(req.userId);

    res.status(200).json({
      data,
    });
  }

  async deleteGdprData(req: Request, res: Response): Promise<void> {
    if (!req.userId) {
      throw new UnauthorizedError();
    }

    await this.authService.deleteGdprData(req.userId);

    res.status(200).json({
      data: {
        message: t('auth.gdpr.deleted', 'Account deleted successfully'),
      },
    });
  }
}
