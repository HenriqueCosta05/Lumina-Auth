import { Router } from 'express';
import { asyncHandler } from '../../infrastructure/middlewares/async-handler';
import { authenticateToken } from '../../infrastructure/middlewares/auth.middleware';
import { requireAdmin } from '../../infrastructure/middlewares/admin.middleware';
import type { IM2mService } from '../../use-cases/m2m/m2m.service';
import { M2mController } from '../controllers/m2m.controller';

export function createM2mRoutes(m2mService: IM2mService): Router {
  const router = Router();
  const controller = new M2mController(m2mService);

  /**
   * @summary OAuth2 client credentials style token endpoint for machine clients
   * @tags M2M
   */
  router.post('/token', asyncHandler((req, res) => controller.token(req, res)));

  /**
   * @summary Create machine client
   * @tags Admin
   * @security Bearer
   */
  router.post('/clients', authenticateToken, requireAdmin, asyncHandler((req, res) => controller.createClient(req, res)));

  /**
   * @summary List machine clients
   * @tags Admin
   * @security Bearer
   */
  router.get('/clients', authenticateToken, requireAdmin, asyncHandler((req, res) => controller.listClients(req, res)));

  return router;
}
