import { Router } from 'express';
import type { IAuthService } from '../../use-cases/auth/auth.service';
import { AuthController } from '../controllers/auth.controller';
import { asyncHandler } from '../../infrastructure/middlewares/async-handler';
import { authenticateToken } from '../../infrastructure/middlewares/auth.middleware';

export function createAuthRoutes(authService: IAuthService): Router {
  const router = Router();
  const controller = new AuthController(authService);

  /**
   * @summary Register a new user
   * @tags Auth
   * @requestBody
   *   required: true
   *   content:
   *     application/json:
   *       schema:
   *         type: object
   *         required: [email, password]
   *         properties:
   *           email:
   *             type: string
   *             format: email
   *           password:
   *             type: string
   *             description: At least 8 chars, uppercase, lowercase, number, special char
   *           firstName:
   *             type: string
   *           lastName:
   *             type: string
   * @response 201
   *   description: User registered successfully
   *   content:
   *     application/json:
   *       schema:
   *         type: object
   *         properties:
   *           data:
   *             type: object
   *             properties:
   *               accessToken:
   *                 type: string
   *               refreshToken:
   *                 type: string
   *               user:
   *                 type: object
   * @response 400 Validation error
   * @response 409 Email already registered
   */
  router.post('/register', asyncHandler((req, res) => controller.register(req, res)));

  /**
   * @summary Login with email and password
   * @tags Auth
   * @requestBody
   *   required: true
   *   content:
   *     application/json:
   *       schema:
   *         type: object
   *         required: [email, password]
   *         properties:
   *           email:
   *             type: string
   *             format: email
   *           password:
   *             type: string
   * @response 200
   *   description: Login successful
   *   content:
   *     application/json:
   *       schema:
   *         type: object
   *         properties:
   *           data:
   *             type: object
   *             properties:
   *               accessToken:
   *                 type: string
   *               refreshToken:
   *                 type: string
   *               user:
   *                 type: object
   * @response 400 Validation error
   * @response 401 Invalid credentials
   */
  router.post('/login', asyncHandler((req, res) => controller.login(req, res)));

  /**
   * @summary Refresh access token
   * @tags Auth
   * @requestBody
   *   required: true
   *   content:
   *     application/json:
   *       schema:
   *         type: object
   *         required: [refreshToken]
   *         properties:
   *           refreshToken:
   *             type: string
   * @response 200
   *   description: Token refreshed successfully
   *   content:
   *     application/json:
   *       schema:
   *         type: object
   *         properties:
   *           data:
   *             type: object
   *             properties:
   *               accessToken:
   *                 type: string
   *               refreshToken:
   *                 type: string
   * @response 400 Validation error
   * @response 401 Invalid token
   */
  router.post('/refresh', asyncHandler((req, res) => controller.refresh(req, res)));

  /**
   * @summary Logout user
   * @tags Auth
   * @requestBody
   *   required: true
   *   content:
   *     application/json:
   *       schema:
   *         type: object
   *         required: [refreshToken]
   *         properties:
   *           refreshToken:
   *             type: string
   * @response 200
   *   description: Logged out successfully
   * @response 400 Validation error
   * @response 401 Invalid token
   */
  router.post('/logout', asyncHandler((req, res) => controller.logout(req, res)));

  /**
   * @summary Get current user profile
   * @tags Auth
   * @security Bearer
   * @response 200
   *   description: User profile
   *   content:
   *     application/json:
   *       schema:
   *         type: object
   *         properties:
   *           data:
   *             type: object
   *             properties:
   *               id:
   *                 type: string
   *               email:
   *                 type: string
   *               firstName:
   *                 type: string
   *               lastName:
   *                 type: string
   *               isActive:
   *                 type: boolean
   * @response 401 Unauthorized
   */
  router.get('/me', authenticateToken, asyncHandler((req, res) => controller.getProfile(req, res)));

  return router;
}
