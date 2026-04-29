import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, UserRole } from '../src/generated/prisma/client';
import { hash } from 'bcryptjs';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is not set');
}

type BootstrapTenant = {
  tenantId: string;
  tenantName: string;
  adminEmail: string;
  adminPassword: string;
  adminFirstName?: string;
  adminLastName?: string;
};

function parseBootstrapTenants(): BootstrapTenant[] {
  const rawTenants = process.env.BOOTSTRAP_TENANTS_JSON;

  if (rawTenants && rawTenants.trim().length > 0) {
    const parsed = JSON.parse(rawTenants) as unknown;

    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('BOOTSTRAP_TENANTS_JSON must be a non-empty JSON array');
    }

    return parsed.map((entry, index) => {
      if (!entry || typeof entry !== 'object') {
        throw new Error(`BOOTSTRAP_TENANTS_JSON entry at index ${index} must be an object`);
      }

      const tenant = entry as Record<string, unknown>;
      const tenantId = typeof tenant.tenantId === 'string' ? tenant.tenantId.trim() : '';
      const tenantName = typeof tenant.tenantName === 'string' ? tenant.tenantName.trim() : '';
      const adminEmail = typeof tenant.adminEmail === 'string' ? tenant.adminEmail.trim() : '';
      const adminPassword = typeof tenant.adminPassword === 'string' ? tenant.adminPassword : '';

      if (!tenantId || !tenantName || !adminEmail || !adminPassword) {
        throw new Error(
          `BOOTSTRAP_TENANTS_JSON entry at index ${index} must include tenantId, tenantName, adminEmail, and adminPassword`,
        );
      }

      return {
        tenantId,
        tenantName,
        adminEmail,
        adminPassword,
        adminFirstName: typeof tenant.adminFirstName === 'string' ? tenant.adminFirstName : undefined,
        adminLastName: typeof tenant.adminLastName === 'string' ? tenant.adminLastName : undefined,
      };
    });
  }

  const tenantId = process.env.BOOTSTRAP_TENANT_ID;
  const tenantName = process.env.BOOTSTRAP_TENANT_NAME;
  const adminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL;
  const adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;

  if (!tenantId || !tenantName || !adminEmail || !adminPassword) {
    throw new Error(
      'Provide BOOTSTRAP_TENANTS_JSON or the single-tenant fallback variables BOOTSTRAP_TENANT_ID, BOOTSTRAP_TENANT_NAME, BOOTSTRAP_ADMIN_EMAIL, and BOOTSTRAP_ADMIN_PASSWORD',
    );
  }

  return [
    {
      tenantId,
      tenantName,
      adminEmail,
      adminPassword,
      adminFirstName: process.env.BOOTSTRAP_ADMIN_FIRST_NAME,
      adminLastName: process.env.BOOTSTRAP_ADMIN_LAST_NAME,
    },
  ];
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

async function main() {
  const tenants = parseBootstrapTenants();
  const bcryptRounds = Number(process.env.BCRYPT_ROUNDS || 10);

  for (const tenant of tenants) {
    const passwordHash = await hash(tenant.adminPassword, bcryptRounds);

    await prisma.tenant.upsert({
      where: { id: tenant.tenantId },
      update: {
        name: tenant.tenantName,
        slug: tenant.tenantId,
        isActive: true,
      },
      create: {
        id: tenant.tenantId,
        name: tenant.tenantName,
        slug: tenant.tenantId,
        isActive: true,
      },
    });

    await prisma.tenantPolicy.upsert({
      where: { tenantId: tenant.tenantId },
      update: {
        allowEmailPassword: true,
        allowSocialLogin: true,
        allowM2m: true,
        allowApiKeys: true,
      },
      create: {
        tenantId: tenant.tenantId,
        allowEmailPassword: true,
        allowSocialLogin: true,
        allowM2m: true,
        allowApiKeys: true,
      },
    });

    await prisma.user.upsert({
      where: { email: tenant.adminEmail },
      update: {
        passwordHash,
        firstName: tenant.adminFirstName || 'System',
        lastName: tenant.adminLastName || 'Admin',
        role: UserRole.ADMIN,
        tenantId: tenant.tenantId,
        isActive: true,
      },
      create: {
        email: tenant.adminEmail,
        passwordHash,
        firstName: tenant.adminFirstName || 'System',
        lastName: tenant.adminLastName || 'Admin',
        role: UserRole.ADMIN,
        tenantId: tenant.tenantId,
        isActive: true,
      },
    });

    console.log(`Bootstrap complete for tenant ${tenant.tenantId} with admin ${tenant.adminEmail}`);
  }
}

main()
  .catch(error => {
    console.error('Bootstrap failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });