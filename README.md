<h1 align="center">Lumina Auth</h1>
<h3 align="center">Authentication service with JWT, refresh rotation, MFA, API keys and multi-tenant policies</h3>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Node.js-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/Prisma-2D3748?style=for-the-badge&logo=prisma&logoColor=white" alt="Prisma" />
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Zod-3E67B1?style=for-the-badge&logo=zod&logoColor=white" alt="Zod" />
  <img src="https://img.shields.io/badge/Jest-C21325?style=for-the-badge&logo=jest&logoColor=white" alt="Jest" />
</p>

## Overview

The `Lumina Auth System` is a centralized, secure, and highly configurable identity management service. Built entirely on Node.js 24, TypeScript, and Express.js, it acts as an **abstraction layer between downstream Client Applications and various Identity Providers (IdPs)**, standardizing both user-level and machine-to-machine (application-level) authentication flows.

By utilizing a stateless, JWT-based architecture and strict security constraints within a Node.js runtime, this system ensures scalable identity verification while abstracting compliance and cryptographic complexities away from individual product teams.

Reference guides live in [docs/API.md](./docs/API.md), [docs/DEVELOPMENT.md](./docs/DEVELOPMENT.md), and [docs/MULTI_TENANT_ADMIN_SOCIAL.md](./docs/MULTI_TENANT_ADMIN_SOCIAL.md).

> **Not ready for production.** Social login is a placeholder: the identity token's signature is not verified, and a social login is linked to an existing account by e-mail automatically. Keep it disabled on any real deployment.

## How it works

![Sequence: login returns an access and refresh token pair, and each refresh revokes the old token](.github/assets/token-flow.svg)

## Quick Start

### 1. Install & Setup
```bash
# Install dependencies
npm install

# Create environment file
cp .env.example .env

# Setup database
npm run prisma:migrate
npm run prisma:generate

# Start development server
npm run dev
```

### 2. Test the API
```bash
# Register a new user
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePass123!",
    "firstName": "John"
  }'

# Login
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePass123!"
  }'
```

For complete API documentation, see [docs/API.md](./docs/API.md).

For multi-tenant, production bootstrap, admin setup, and social login implementation steps, see [docs/MULTI_TENANT_ADMIN_SOCIAL.md](./docs/MULTI_TENANT_ADMIN_SOCIAL.md).

## Multi-Tenancy

This service supports multi-tenant operation. To target requests to a specific tenant include the `X-Tenant-Id` HTTP header (or the alternate `X-Tenant`) with the tenant identifier. Tenants are not created by registration or login: a request for an unknown tenant returns `403`. Create it first with `npm run db:bootstrap`.

Example: register under a tenant
```bash
curl -X POST http://localhost:3000/auth/register \
   -H "Content-Type: application/json" \
   -H "X-Tenant-Id: your-tenant-id" \
   -d '{
      "email": "user@example.com",
      "password": "SecurePass123!",
      "firstName": "John"
   }'
```

Tenant-specific policies may restrict allowed authentication vectors (email/password, social, M2M, API keys). If a tenant policy disables a flow, requests targeting that tenant will receive a forbidden response.

In production, the first tenant and admin account should be bootstrapped manually in the database before exposing public registration. See [docs/MULTI_TENANT_ADMIN_SOCIAL.md](./docs/MULTI_TENANT_ADMIN_SOCIAL.md) for the recommended script-based setup.

## Core Features

### ✅ Currently Implemented

1. **Email/Password Authentication**
   - User registration with password complexity validation
   - Secure login with bcrypt password hashing
   - Account lockout after 5 failed attempts (15 minutes)

2. **Token Management**
   - JWT access tokens (15 minute expiry)
   - Refresh tokens with rotation (7 day expiry)
   - Refresh token revocation on logout (access tokens stay valid until they expire)

3. **Security Controls**
   - Helmet.js for HTTP security headers
   - CORS protection with configurable origins
   - IP-based rate limiting (100 requests/15 min in general, 5 requests/15 min on `/auth/*`)
   - Password complexity validation (8+ chars, upper, lower, number, special)
   - Brute-force protection with timed account locks

4. **Database & Persistence**
   - PostgreSQL with Prisma ORM
   - User profiles with login tracking
   - Refresh token storage with revocation tracking
   - Account lock audit logs

5. **Developer Experience**
   - TypeScript with strict mode
   - Zod schema validation
   - i18n support for user-facing messages
   - Comprehensive error handling
   - Jest + Supertest for testing
   - Clean architecture following SOLID principles

### 🚀 Recently Implemented

- Social OAuth 2.0 / OIDC-style provider login flow (Google, GitHub, Meta)
- Machine-to-Machine (M2M) authentication with client credentials
- API Keys for third-party integrations
- Multi-factor authentication (MFA) with TOTP
- Session management & device tracking with selective revocation
- Admin management endpoints for users and sessions
- GDPR compliance features (data export, account deletion)
- Tenant-specific authentication policies

## Core Features (Vision)

This section is the design goal, not the current behaviour. In particular, account linking does not yet require re-authentication, there is no Redis blocklist, and MFA is not enforced by tenant policy.

1. Identity & Access Management

* Multi-Vector Authentication: Supports standard credential-based login (Email/Password) and federated Social OAuth 2.0 / OIDC (Google, GitHub, Meta).

* Machine-to-Machine (M2M) Auth: Secures internal microservices and external third-party integrations via static API Keys or OAuth 2.0 Client Credentials grants.

* Just-In-Time (JIT) Provisioning: Automatically provisions internal user profiles upon successful first-time federated social login.

* Unified Identity Schema: Normalizes disparate user payloads from multiple social providers into a single, predictable identity schema for downstream applications.

2. Security Controls

* Account Linking: Prevents account takeover by requiring primary authentication verification when a social login attempts to use an email already registered in the system.

* Brute-Force Mitigation: Implements temporary 15-minute account lockouts following 5 consecutive failed authentication attempts. ✅

* Password Policies: Enforces strict password complexity (min. 8 characters, uppercase, lowercase, number, special character). ✅

* Rate Limiting: Enforces strict IP-based and Client-based rate limiting across all public-facing authentication endpoints. (IP-based only today.)

3. Session & Token Management

* Stateless API: Operates statelessly using JSON Web Tokens (JWT) adhering to `RFC 7519`. ✅

* Refresh Token Rotation: Employs short-lived Access Tokens (15 minutes) and long-lived Refresh Tokens (7 days) that are securely rotated upon use. ✅

* Distributed Blocklisting: Integrates with centralized caching (e.g., Redis) to immediately invalidate tokens upon explicit logout or account deletion.

4. Compliance & Administration

* GDPR Ready: Built-in flows to handle "Right to Erasure" (account and PII deletion), including cascading token revocation and secure data scrubbing.

* Tenant-Specific Policies: Allows Administrators to dynamically configure allowed authentication vectors and policies on a per-Client-Application basis.

## System Actors

1. End User: Human users authenticating into a registered Client Application.
2. Client Application: Registered applications (web, mobile, or backend microservices) requesting identity or access tokens.
3. Identity Provider (IdP): External OAuth/OIDC providers (e.g., Google, GitHub).
4. Administrator: Internal privileged users managing client domain configurations and security policies.
