import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';
import { createAuthRoutes } from './interfaces/routes/auth.routes';
import { AuthService } from './use-cases/auth/auth.service';
import { AuthRepository } from './infrastructure/utils/repositories/auth.repository';
import { errorHandler } from './infrastructure/middlewares/error-handler';
import { asyncHandler } from './infrastructure/middlewares/async-handler';
import { initializeI18n } from './infrastructure/internationalization/i18n';

// Initialize i18n
initializeI18n().catch(err => {
  console.error('Failed to initialize i18n:', err);
  process.exit(1);
});

// Initialize Prisma with adapter
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is not set');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

// Create Express app
const app = express();

// Trust proxy
app.set('trust proxy', 1);

// Security middleware
app.use(helmet());

// CORS configuration
const corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:3000';
app.use(
  cors({
    origin: corsOrigin.split(',').map(o => o.trim()),
    credentials: true,
  }),
);

// Rate limiting
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Stricter limit for auth endpoints
  message: 'Too many authentication attempts, please try again later.',
});

app.use(generalLimiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Disable x-powered-by header
app.disable('x-powered-by');

// Health check endpoint
app.get('/health', asyncHandler(async (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
}));

// Initialize services and repositories
const authRepository = new AuthRepository(prisma);
const authService = new AuthService(authRepository);

// Mount routes
const authRoutes = createAuthRoutes(authService);
app.use('/auth', authLimiter, authRoutes);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
    },
  });
});

// Global error handler (must be last)
app.use(errorHandler);

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully...');
  await prisma.$disconnect();
  process.exit(0);
});

export { app, prisma };
