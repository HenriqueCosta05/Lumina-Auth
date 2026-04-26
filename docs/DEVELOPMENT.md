# Development Guide

## Quick Start

### Prerequisites
- Node.js 24+
- PostgreSQL 14+
- npm or yarn

### Installation

1. **Install dependencies**
```bash
npm install
```

2. **Setup environment**
```bash
cp .env.example .env
# Edit .env with your local database URL
```

3. **Setup database**
```bash
npm run prisma:migrate
npm run prisma:generate
```

4. **Start development server**
```bash
npm run dev
```

Server will run on `http://localhost:3000`

## Project Structure

```
src/
├── @types/                  # TypeScript type definitions
├── entities/                # Database entity models
├── generated/prisma/        # Auto-generated Prisma client
├── infrastructure/
│   ├── config/             # App configuration
│   ├── internationalization/ # i18n setup
│   ├── middlewares/        # Express middlewares
│   └── utils/              # Utility functions
├── interfaces/
│   ├── controllers/        # Route controllers
│   ├── dtos/              # Data Transfer Objects
│   ├── repositories/      # Data access interfaces
│   └── routes/            # Route definitions
├── third-party/           # Third-party integrations
├── use-cases/auth/        # Business logic
├── app.ts                 # Express app setup
└── index.ts               # Entry point
```

## Available Scripts

### Development
- `npm run dev` - Start development server with hot reload
- `npm run build` - Build TypeScript to JavaScript
- `npm run start` - Run production build

### Code Quality
- `npm run typecheck` - Run TypeScript type checker
- `npm run lint` - Run ESLint
- `npm run format` - Format code with Prettier

### Database
- `npm run prisma:migrate` - Create and apply migrations
- `npm run prisma:generate` - Generate Prisma client
- `npm run prisma:studio` - Open Prisma Studio for data viewing

### Testing
- `npm test` - Run all tests
- `npm run test:watch` - Run tests in watch mode
- `npm run test:cov` - Generate coverage report

## Environment Variables

See `.env.example` for all available configuration options.

### Key Variables
- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - Secret for access tokens
- `JWT_REFRESH_SECRET` - Secret for refresh tokens
- `NODE_ENV` - Environment (development/production/test)

## API Endpoints

### Authentication
- `POST /auth/register` - Register new user
- `POST /auth/login` - Login with email and password
- `POST /auth/social/login` - Login/register via social provider
- `POST /auth/refresh` - Refresh access token
- `POST /auth/logout` - Logout user
- `GET /auth/me` - Get current user profile (requires Bearer token)

### API Keys & Integrations
- `POST /auth/api-keys` - Create API key (requires Bearer token)
- `GET /auth/api-keys` - List API keys (requires Bearer token)
- `DELETE /auth/api-keys/:id` - Revoke API key (requires Bearer token)
- `GET /integrations/me` - Validate integration API key (requires `x-api-key`)

### M2M
- `POST /m2m/token` - Client credentials style token issuance
- `POST /m2m/clients` - Create machine client (admin only)
- `GET /m2m/clients` - List machine clients (admin only)

### Admin
- `GET /admin/users` - List users
- `PATCH /admin/users/:id/status` - Enable/disable user
- `PATCH /admin/users/:id/lock` - Lock user temporarily
- `GET /admin/users/:id/sessions` - List user sessions
- `PUT /admin/tenants/:tenantId/policy` - Upsert tenant auth policy
- `GET /admin/tenants/:tenantId/policy` - Read tenant auth policy

### Health
- `GET /health` - Health check

## Authentication Flow

1. User registers with email and password
2. Password is hashed with bcrypt (10 rounds)
3. User receives access token (15 min) and refresh token (7 days)
4. Access token used to authenticate requests
5. Refresh token used to get new access token when expired
6. Failed login attempts tracked (max 5 before 15-min lockout)

## Security Features

- Helmet.js for HTTP security headers
- CORS protection with configurable origins
- Rate limiting (100 req/15min general, 5 req/15min auth)
- Bcrypt password hashing with configurable rounds
- JWT token rotation on refresh
- Account lockout after failed attempts
- Password complexity enforcement
- i18n for user-facing error messages

## Multi-tenant Operations

For admin bootstrap, tenant creation, and social-login implementation details, see:

- `docs/MULTI_TENANT_ADMIN_SOCIAL.md`

## Testing

### Unit Tests
Tests for business logic in `/test/unit/`
```bash
npm test -- --testPathPattern=unit
```

### Integration Tests
Tests for API routes in `/test/integration/`
```bash
npm test -- --testPathPattern=integration
```

### Test Database
Tests use an in-memory or temporary database configured in `jest.config.js`

## Debugging

### VS Code
1. Create `.vscode/launch.json`:
```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "node",
      "request": "launch",
      "name": "Launch",
      "program": "${workspaceFolder}/src/index.ts",
      "preLaunchTask": "npm: dev",
      "outFiles": ["${workspaceFolder}/dist/**/*.js"],
      "sourceMaps": true
    }
  ]
}
```

2. Set breakpoints and press F5

### Console Logging
Use `console.log()` for quick debugging during development

## Database Migrations

### Create Migration
```bash
npm run prisma:migrate
```
Follow the prompts to name your migration

### View Migrations
```bash
npm run prisma:studio
```

### Reset Database (dev only!)
```bash
npx prisma migrate reset
```

## Performance Optimization

- Database queries are optimized with proper indexes
- JWT verification is cached in middleware
- Password hashing uses optimized bcrypt rounds
- Rate limiting prevents abuse

## Troubleshooting

### Database Connection Issues
- Verify DATABASE_URL in .env
- Check PostgreSQL is running
- Ensure database exists

### Build Errors
- Clear `node_modules` and `dist`
- Run `npm install` again
- Check TypeScript version: `npx tsc -v`

### Test Failures
- Ensure test database is configured
- Check test isolation (no shared state)
- Review test logs with `npm test -- --verbose`

## Contributing

1. Create feature branch: `git checkout -b feat/your-feature`
2. Make changes following the architecture
3. Write tests for new features
4. Run tests and typecheck before commit
5. Commit with conventional commits: `feat:`, `fix:`, `docs:`, etc.
6. Push and create pull request

## Resources

- [Express.js Documentation](https://expressjs.com/)
- [Prisma Documentation](https://www.prisma.io/docs/)
- [Zod Validation](https://zod.dev/)
- [JWT RFC 7519](https://tools.ietf.org/html/rfc7519)
- [OWASP Security](https://owasp.org/)
