import type { Request, Response } from 'express';
import type { IAuthService } from '../../use-cases/auth/auth.service';
import { RegisterUserBodySchema, LoginUserBodySchema, RefreshTokenBodySchema, LogoutBodySchema } from '../../interfaces/dtos/auth.dto';
import { ValidationError, UnauthorizedError } from '../../infrastructure/utils/errors';
import { t } from '../../infrastructure/internationalization/i18n';

export class AuthController {
  constructor(private readonly authService: IAuthService) {}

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

    const result = await this.authService.register(validation.data);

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

    const result = await this.authService.login(validation.data);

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
}
