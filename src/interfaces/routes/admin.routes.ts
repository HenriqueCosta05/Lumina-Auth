import { Router } from 'express';
import { asyncHandler } from '../../infrastructure/middlewares/async-handler';
import { authenticateToken } from '../../infrastructure/middlewares/auth.middleware';
import { requireAdmin } from '../../infrastructure/middlewares/admin.middleware';
import { AdminController } from '../controllers/admin.controller';
import type { IAdminService } from '../../use-cases/admin/admin.service';

export function createAdminRoutes(adminService: IAdminService): Router {
  const router = Router();
  const controller = new AdminController(adminService);

  router.use(authenticateToken, requireAdmin);

  /**
   * @summary List users for administration
   * @tags Admin
   * @security Bearer
   */
  router.get('/users', asyncHandler((req, res) => controller.listUsers(req, res)));

  /**
   * @summary Update user active status
   * @tags Admin
   * @security Bearer
   */
  router.patch('/users/:id/status', asyncHandler((req, res) => controller.setUserStatus(req, res)));

  /**
   * @summary Lock a user account for a period
   * @tags Admin
   * @security Bearer
   */
  router.patch('/users/:id/lock', asyncHandler((req, res) => controller.lockUser(req, res)));

  /**
   * @summary List sessions for a specific user
   * @tags Admin
   * @security Bearer
   */
  router.get('/users/:id/sessions', asyncHandler((req, res) => controller.listUserSessions(req, res)));

  /**
   * @summary Upsert tenant auth policy
   * @tags Admin
   * @security Bearer
   */
  router.put('/tenants/:tenantId/policy', asyncHandler((req, res) => controller.setTenantPolicy(req, res)));

  /**
   * @summary Get tenant auth policy
   * @tags Admin
   * @security Bearer
   */
  router.get('/tenants/:tenantId/policy', asyncHandler((req, res) => controller.getTenantPolicy(req, res)));

  return router;
}
