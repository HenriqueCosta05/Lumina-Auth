import type { Request, Response } from 'express';
import { ValidationError } from '../../infrastructure/utils/errors';
import { t } from '../../infrastructure/internationalization/i18n';
import type { IAdminService } from '../../use-cases/admin/admin.service';
import {
  AdminListUsersQuerySchema,
  AdminLockUserBodySchema,
  AdminSetUserStatusBodySchema,
  AdminUserIdParamsSchema,
  TenantPolicyBodySchema,
} from '../dtos/admin.dto';

export class AdminController {
  constructor(private readonly adminService: IAdminService) {}

  async listUsers(req: Request, res: Response): Promise<void> {
    const queryValidation = AdminListUsersQuerySchema.safeParse(req.query);

    if (!queryValidation.success) {
      throw new ValidationError(t('auth.errors.validationError', 'Validation error'), queryValidation.error.issues);
    }

    const result = await this.adminService.listUsers(queryValidation.data.page, queryValidation.data.pageSize);

    res.status(200).json({ data: result.users, meta: result.meta });
  }

  async setUserStatus(req: Request, res: Response): Promise<void> {
    const paramsValidation = AdminUserIdParamsSchema.safeParse(req.params);
    const bodyValidation = AdminSetUserStatusBodySchema.safeParse(req.body);

    if (!paramsValidation.success) {
      throw new ValidationError(
        t('auth.errors.validationError', 'Validation error'),
        paramsValidation.error.issues,
      );
    }

    if (!bodyValidation.success) {
      throw new ValidationError(
        t('auth.errors.validationError', 'Validation error'),
        bodyValidation.error.issues,
      );
    }

    await this.adminService.setUserStatus(paramsValidation.data.id, bodyValidation.data);

    res.status(200).json({
      data: { message: t('auth.admin.userStatusUpdated', 'User status updated successfully') },
    });
  }

  async lockUser(req: Request, res: Response): Promise<void> {
    const paramsValidation = AdminUserIdParamsSchema.safeParse(req.params);
    const bodyValidation = AdminLockUserBodySchema.safeParse(req.body);

    if (!paramsValidation.success) {
      throw new ValidationError(
        t('auth.errors.validationError', 'Validation error'),
        paramsValidation.error.issues,
      );
    }

    if (!bodyValidation.success) {
      throw new ValidationError(
        t('auth.errors.validationError', 'Validation error'),
        bodyValidation.error.issues,
      );
    }

    await this.adminService.lockUser(paramsValidation.data.id, bodyValidation.data);

    res.status(200).json({
      data: { message: t('auth.admin.userLocked', 'User locked successfully') },
    });
  }

  async listUserSessions(req: Request, res: Response): Promise<void> {
    const paramsValidation = AdminUserIdParamsSchema.safeParse(req.params);

    if (!paramsValidation.success) {
      throw new ValidationError(t('auth.errors.validationError', 'Validation error'), paramsValidation.error.issues);
    }

    const sessions = await this.adminService.listUserSessions(paramsValidation.data.id);

    res.status(200).json({ data: sessions });
  }

  async setTenantPolicy(req: Request, res: Response): Promise<void> {
    const tenantId = typeof req.params.tenantId === 'string' ? req.params.tenantId : undefined;
    const bodyValidation = TenantPolicyBodySchema.safeParse(req.body);

    if (!tenantId || !bodyValidation.success) {
      throw new ValidationError(
        t('auth.errors.validationError', 'Validation error'),
        bodyValidation.success ? [{ path: ['tenantId'], message: 'tenantId is required' }] : bodyValidation.error.issues,
      );
    }

    const policy = await this.adminService.setTenantPolicy(tenantId, bodyValidation.data);

    res.status(200).json({ data: policy });
  }

  async getTenantPolicy(req: Request, res: Response): Promise<void> {
    const tenantId = typeof req.params.tenantId === 'string' ? req.params.tenantId : undefined;

    if (!tenantId) {
      throw new ValidationError(t('auth.errors.validationError', 'Validation error'), [
        { path: ['tenantId'], message: 'tenantId is required' },
      ]);
    }

    const policy = await this.adminService.getTenantPolicy(tenantId);

    res.status(200).json({ data: policy });
  }
}
