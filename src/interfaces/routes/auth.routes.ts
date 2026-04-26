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
   * @summary Login or register with social provider token
   * @tags Auth
   * @requestBody
   *   required: true
   *   content:
   *     application/json:
   *       schema:
   *         type: object
   *         required: [provider, idToken]
   *         properties:
   *           provider:
   *             type: string
   *             enum: [GOOGLE, GITHUB, META]
   *           idToken:
   *             type: string
   *           mfaCode:
   *             type: string
   * @response 200
   *   description: Social login successful
   */
  router.post('/social/login', asyncHandler((req, res) => controller.socialLogin(req, res)));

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

  /**
   * @summary Setup MFA
   * @tags Auth
   * @security Bearer
   * @response 200 MFA secret and otpauth URI
   */
  router.post('/mfa/setup', authenticateToken, asyncHandler((req, res) => controller.setupMfa(req, res)));

  /**
   * @summary Enable MFA
   * @tags Auth
   * @security Bearer
   * @response 200 MFA enabled
   */
  router.post('/mfa/enable', authenticateToken, asyncHandler((req, res) => controller.enableMfa(req, res)));

  /**
   * @summary Disable MFA
   * @tags Auth
   * @security Bearer
   * @response 200 MFA disabled
   */
  router.post('/mfa/disable', authenticateToken, asyncHandler((req, res) => controller.disableMfa(req, res)));

  /**
   * @summary List active and revoked sessions
   * @tags Auth
   * @security Bearer
   * @response 200 Sessions list
   */
  router.get('/sessions', authenticateToken, asyncHandler((req, res) => controller.listSessions(req, res)));

  /**
   * @summary Revoke one session by id
   * @tags Auth
   * @security Bearer
   * @response 200 Session revoked
   */
  router.delete('/sessions/:id', authenticateToken, asyncHandler((req, res) => controller.revokeSession(req, res)));

  /**
   * @summary Export GDPR user data
   * @tags Auth
   * @security Bearer
   * @response 200 User data export
   */
  router.get('/gdpr/export', authenticateToken, asyncHandler((req, res) => controller.exportGdprData(req, res)));

  /**
   * @summary Delete account and related personal data
   * @tags Auth
   * @security Bearer
   * @response 200 Account deleted
   */
  router.delete('/gdpr/account', authenticateToken, asyncHandler((req, res) => controller.deleteGdprData(req, res)));

  return router;
}
