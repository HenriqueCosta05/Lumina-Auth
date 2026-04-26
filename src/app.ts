import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client';
import { createApp } from './app-factory';
import { AuthService } from './use-cases/auth/auth.service';
import { AuthRepository } from './infrastructure/utils/repositories/auth.repository';
import { ApiKeyService } from './use-cases/api-key/api-key.service';
import { ApiKeyRepository } from './infrastructure/utils/repositories/api-key.repository';
import { AdminRepository } from './infrastructure/utils/repositories/admin.repository';
import { AdminService } from './use-cases/admin/admin.service';
import { M2mRepository } from './infrastructure/utils/repositories/m2m.repository';
import { M2mService } from './use-cases/m2m/m2m.service';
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
const adminRepository = new AdminRepository(prisma);
const adminService = new AdminService(adminRepository);
const m2mRepository = new M2mRepository(prisma);
const m2mService = new M2mService(m2mRepository);
const app = createApp(authService, apiKeyService, adminService, m2mService);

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
