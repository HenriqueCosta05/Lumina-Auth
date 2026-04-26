import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { createAuthRoutes } from './interfaces/routes/auth.routes';
import { createApiKeyRoutes } from './interfaces/routes/api-key.routes';
import { createIntegrationRoutes } from './interfaces/routes/integration.routes';
import { createAdminRoutes } from './interfaces/routes/admin.routes';
import { createM2mRoutes } from './interfaces/routes/m2m.routes';
import { errorHandler } from './infrastructure/middlewares/error-handler';
import { asyncHandler } from './infrastructure/middlewares/async-handler';
import { resolveTenant } from './infrastructure/middlewares/tenant.middleware';
import type { IAuthService } from './use-cases/auth/auth.service';
import type { IApiKeyService } from './use-cases/api-key/api-key.service';
import type { IAdminService } from './use-cases/admin/admin.service';
import type { IM2mService } from './use-cases/m2m/m2m.service';

export function createApp(
  authService: IAuthService,
  apiKeyService?: IApiKeyService,
  adminService?: IAdminService,
  m2mService?: IM2mService,
): express.Express {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());

  const corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:3000';
  app.use(
    cors({
      origin: corsOrigin.split(',').map(origin => origin.trim()),
      credentials: true,
    }),
  );

  const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: Number(process.env.GENERAL_RATE_LIMIT_MAX || 100),
    message: 'Too many requests from this IP, please try again later.',
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: Number(process.env.AUTH_RATE_LIMIT_MAX || 5),
    message: 'Too many authentication attempts, please try again later.',
  });

  app.use(generalLimiter);
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ limit: '10mb', extended: true }));
  app.use(resolveTenant);
  app.disable('x-powered-by');

  app.get(
    '/health',
    asyncHandler(async (_req, res) => {
      res.json({ status: 'ok', timestamp: new Date().toISOString() });
    }),
  );

  const authRoutes = createAuthRoutes(authService);
  app.use('/auth', authLimiter, authRoutes);

  if (apiKeyService) {
    // /auth/api-keys already passes through /auth + authLimiter above.
    app.use('/auth/api-keys', createApiKeyRoutes(apiKeyService));
    app.use('/integrations', createIntegrationRoutes(apiKeyService));
  }

  if (adminService) {
    app.use('/admin', createAdminRoutes(adminService));
  }

  if (m2mService) {
    app.use('/m2m', createM2mRoutes(m2mService));
  }

  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found',
      },
    });
  });

  app.use(errorHandler);

  return app;
}