import { Router } from 'express';
import type { IApiKeyService } from '../../use-cases/api-key/api-key.service';
import { ApiKeyController } from '../controllers/api-key.controller';
import { asyncHandler } from '../../infrastructure/middlewares/async-handler';
import { authenticateApiKey } from '../../infrastructure/middlewares/api-key.middleware';

export function createIntegrationRoutes(apiKeyService: IApiKeyService): Router {
  const router = Router();
  const controller = new ApiKeyController(apiKeyService);

  /**
   * @summary Validate the current API key
   * @tags Integrations
   * @security ApiKeyAuth
   * @response 200
   *   description: Current API key metadata
   * @response 401 Unauthorized
   */
  router.get('/me', authenticateApiKey(apiKeyService), asyncHandler((req, res) => controller.verify(req, res)));

  return router;
}