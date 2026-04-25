import { Router } from 'express';
import type { IApiKeyService } from '../../use-cases/api-key/api-key.service';
import { ApiKeyController } from '../controllers/api-key.controller';
import { asyncHandler } from '../../infrastructure/middlewares/async-handler';
import { authenticateToken } from '../../infrastructure/middlewares/auth.middleware';

export function createApiKeyRoutes(apiKeyService: IApiKeyService): Router {
  const router = Router();
  const controller = new ApiKeyController(apiKeyService);

  /**
   * @summary Create a new API key
   * @tags Auth
   * @security Bearer
   * @requestBody
   *   required: true
   *   content:
   *     application/json:
   *       schema:
   *         type: object
   *         required: [name]
   *         properties:
   *           name:
   *             type: string
   *             description: Human-readable API key name
   * @response 201
   *   description: API key created successfully
   * @response 400 Validation error
   * @response 401 Unauthorized
   */
  router.post('/', authenticateToken, asyncHandler((req, res) => controller.create(req, res)));

  /**
   * @summary List API keys for the authenticated user
   * @tags Auth
   * @security Bearer
   * @response 200
   *   description: API keys list
   * @response 401 Unauthorized
   */
  router.get('/', authenticateToken, asyncHandler((req, res) => controller.list(req, res)));

  /**
   * @summary Revoke an API key
   * @tags Auth
   * @security Bearer
   * @requestParam id
   * @response 200
   *   description: API key revoked successfully
   * @response 400 Validation error
   * @response 401 Unauthorized
   * @response 403 Forbidden
   */
  router.delete('/:id', authenticateToken, asyncHandler((req, res) => controller.revoke(req, res)));

  return router;
}