import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';
import { createApp } from './app-factory';
import { AuthService } from './use-cases/auth/auth.service';
import { AuthRepository } from './infrastructure/utils/repositories/auth.repository';
import { ApiKeyService } from './use-cases/api-key/api-key.service';
import { ApiKeyRepository } from './infrastructure/utils/repositories/api-key.repository';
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

const authRepository = new AuthRepository(prisma);
const authService = new AuthService(authRepository);
const apiKeyRepository = new ApiKeyRepository(prisma);
const apiKeyService = new ApiKeyService(apiKeyRepository);
const app = createApp(authService, apiKeyService);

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
