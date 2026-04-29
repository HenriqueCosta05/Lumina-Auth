# Multi-Tenant, Admin Bootstrap, and Social Login Guide

This guide covers practical operations for:

- Bootstrapping an admin user
- Creating and configuring a tenant
- Running tenant-scoped auth flows (user and application level)
- Implementing social login in this project

## 1) Multi-tenant model in Lumina Auth

Tenant context is resolved from header `x-tenant-id` and enforced in authentication flows.

### User-level tenant enforcement

- `POST /auth/register` creates tenant-bound users when `x-tenant-id` is present.
- `POST /auth/login` and `POST /auth/social/login` reject cross-tenant identity usage.

### Application-level tenant enforcement

- `POST /m2m/token` rejects client credentials from a different tenant.
- `GET /integrations/me` (API key auth) rejects API keys used outside their tenant.
- Tenant policy flags are enforced:
  - `allowEmailPassword`
  - `allowSocialLogin`
  - `allowM2m`
  - `allowApiKeys`

## 2) Create your first admin user

There is no public bootstrap endpoint by design. In production, bootstrap the first tenant and admin user directly in the database before exposing `POST /auth/register`.

### Option A: Production bootstrap script (recommended)

Set `BOOTSTRAP_TENANTS_JSON` in your production environment and run:

```bash
npm run db:bootstrap
```

This script is idempotent and will:

- Create or update each tenant record
- Create or update each tenant policy
- Create or update each tenant admin user

Recommended format:

```json
[
  {
    "tenantId": "tenant-acme",
    "tenantName": "Acme",
    "adminEmail": "admin@acme.com",
    "adminPassword": "ChangeMe123!"
  },
  {
    "tenantId": "tenant-zen",
    "tenantName": "Zen",
    "adminEmail": "admin@zen.com",
    "adminPassword": "ChangeMe123!"
  }
]
```

Fallback variables for bootstrapping one tenant are also supported:

- `BOOTSTRAP_TENANT_ID`
- `BOOTSTRAP_TENANT_NAME`
- `BOOTSTRAP_ADMIN_EMAIL`
- `BOOTSTRAP_ADMIN_PASSWORD`

Optional variables:

- `BOOTSTRAP_ADMIN_FIRST_NAME`
- `BOOTSTRAP_ADMIN_LAST_NAME`

### Option B: SQL bootstrap

1. Register a normal user via `POST /auth/register`.
2. Promote this user to admin role:

```sql
UPDATE "User"
SET role = 'ADMIN',
    "tenantId" = 'tenant-acme'
WHERE email = 'admin@acme.com';
```

3. (Optional) Ensure tenant exists:

```sql
INSERT INTO "Tenant" (id, slug, name, "isActive", "createdAt", "updatedAt")
VALUES ('tenant-acme', 'tenant-acme', 'Acme', true, NOW(), NOW())
ON CONFLICT (id) DO NOTHING;
```

### Option B: Prisma Studio

1. Run `npm run prisma:studio`.
2. Open the `User` table.
3. Set `role = ADMIN` and `tenantId = <your-tenant-id>`.
4. Save changes.

## 3) Create a new tenant and policy

Use the admin endpoint below. It upserts policy and creates the tenant if missing.

### Set tenant policy

```bash
curl -X PUT http://localhost:3000/admin/tenants/tenant-acme/policy \
  -H "Authorization: Bearer <admin_access_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "allowEmailPassword": true,
    "allowSocialLogin": true,
    "requireMfa": false,
    "allowM2m": true,
    "allowApiKeys": true
  }'
```

### Get tenant policy

```bash
curl -X GET http://localhost:3000/admin/tenants/tenant-acme/policy \
  -H "Authorization: Bearer <admin_access_token>"
```

## 4) Tenant-scoped user auth usage

Always send the tenant header for tenant-bound clients:

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "x-tenant-id: tenant-acme" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@acme.com",
    "password": "SecurePass123!"
  }'
```

## 5) Tenant-scoped application auth usage

### M2M token

```bash
curl -X POST http://localhost:3000/m2m/token \
  -H "x-tenant-id: tenant-acme" \
  -H "Content-Type: application/json" \
  -d '{
    "clientId": "m2m_xxx",
    "clientSecret": "<secret>",
    "scope": "orders:read"
  }'
```

### API key validation

```bash
curl -X GET http://localhost:3000/integrations/me \
  -H "x-tenant-id: tenant-acme" \
  -H "x-api-key: <prefix.secret>"
```

## 6) Social login implementation details

Endpoint:

- `POST /auth/social/login`

Request body:

```json
{
  "provider": "GOOGLE",
  "idToken": "<provider-token>",
  "mfaCode": "123456"
}
```

### Current project behavior

Social token verification currently uses a development-friendly adapter in `src/infrastructure/utils/social-token.ts`:

- It accepts `idToken` as base64url JSON payload.
- Required payload fields: `sub`, `email`.
- Optional fields: `firstName`, `lastName`, `emailVerified`.

Example dev token payload:

```json
{
  "sub": "provider-user-123",
  "email": "user@acme.com",
  "firstName": "Jane",
  "lastName": "Doe",
  "emailVerified": true
}
```

Encode it as base64url and send as `idToken`.

### Production hardening checklist

1. Replace the dev parser with provider signature verification (Google/GitHub/Meta).
2. Validate `iss`, `aud`, `exp`, and nonce/state where applicable.
3. Reject unverified emails when provider sends verification flags.
4. Keep account linking protections for existing emails.
5. Keep tenant policy checks (`allowSocialLogin`) enabled.

## 7) Operational checklist

- Always include `x-tenant-id` in tenant-scoped clients.
- Keep one admin account per tenant for isolation.
- Disable auth vectors per tenant via policy when not needed.
- Use separate M2M clients and API keys per tenant.
- Rotate machine secrets and API keys on a regular schedule.
