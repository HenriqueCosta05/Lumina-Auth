import request from 'supertest';
import { jest } from '@jest/globals';
import { createApp } from '../../src/app-factory';
import type { IAuthService } from '../../src/use-cases/auth/auth.service';
import { ConflictError, UnauthorizedError } from '../../src/infrastructure/utils/errors';
import { generateAccessToken } from '../../src/infrastructure/utils/jwt';

const createMockAuthService = (): IAuthService => ({
  register: jest.fn(),
  login: jest.fn(),
  socialLogin: jest.fn(),
  refreshToken: jest.fn(),
  logout: jest.fn(),
  getUserProfile: jest.fn(),
  setupMfa: jest.fn(),
  enableMfa: jest.fn(),
  disableMfa: jest.fn(),
  listSessions: jest.fn(),
  revokeSession: jest.fn(),
  exportGdprData: jest.fn(),
  deleteGdprData: jest.fn(),
} as IAuthService);

describe('Auth Routes Integration Tests', () => {
  let authService: IAuthService;
  let app = createApp(createMockAuthService());

  beforeEach(() => {
    authService = createMockAuthService();
    app = createApp(authService);
    jest.clearAllMocks();
  });

  describe('POST /auth/register', () => {
    it('should register a new user successfully', async () => {
      jest.mocked(authService.register).mockResolvedValue({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        user: {
          id: 'user-123',
          email: 'test@example.com',
          firstName: 'John',
          lastName: 'Doe',
        },
      });

      const response = await request(app).post('/auth/register').send({
        email: `test-${Date.now()}@example.com`,
        password: 'SecurePass123!',
        firstName: 'John',
        lastName: 'Doe',
      });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveProperty('accessToken');
      expect(response.body.data).toHaveProperty('refreshToken');
      expect(response.body.data.user).toHaveProperty('id');
      expect(response.body.data.user).toHaveProperty('email');
    });

    it('should pass tenant context from header to service on register', async () => {
      jest.mocked(authService.register).mockResolvedValue({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        user: {
          id: 'user-123',
          email: 'tenant-user@example.com',
          firstName: 'John',
          lastName: 'Tenant',
        },
      });

      const response = await request(app)
        .post('/auth/register')
        .set('x-tenant-id', 'tenant-1')
        .send({
          email: 'tenant-user@example.com',
          password: 'SecurePass123!',
          firstName: 'John',
          lastName: 'Tenant',
        });

      expect(response.status).toBe(201);
      expect(authService.register).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'tenant-user@example.com' }),
        expect.any(Object),
        'tenant-1',
      );
    });

    it('should return 400 for invalid email', async () => {
      const response = await request(app).post('/auth/register').send({
        email: 'invalid-email',
        password: 'SecurePass123!',
      });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 for weak password', async () => {
      const response = await request(app).post('/auth/register').send({
        email: `test-${Date.now()}@example.com`,
        password: 'weak',
      });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 409 if email already registered', async () => {
      const email = `test-${Date.now()}@example.com`;

      jest.mocked(authService.register).mockResolvedValueOnce({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        user: {
          id: 'user-123',
          email,
          firstName: null,
          lastName: null,
        },
      });
      jest.mocked(authService.register).mockRejectedValueOnce(
        new ConflictError('Email is already registered'),
      );

      // First registration
      await request(app).post('/auth/register').send({
        email,
        password: 'SecurePass123!',
      });

      // Second registration with same email
      const response = await request(app).post('/auth/register').send({
        email,
        password: 'SecurePass123!',
      });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('CONFLICT');
    });
  });

  describe('POST /auth/login', () => {
    let testEmail: string;
    let testPassword: string;

    beforeAll(async () => {
      testEmail = `test-login-${Date.now()}@example.com`;
      testPassword = 'SecurePass123!';
    });

    it('should login user successfully', async () => {
      jest.mocked(authService.login).mockResolvedValue({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        user: {
          id: 'user-123',
          email: testEmail,
          firstName: 'John',
          lastName: 'Doe',
        },
      });

      const response = await request(app).post('/auth/login').send({
        email: testEmail,
        password: testPassword,
      });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveProperty('accessToken');
      expect(response.body.data).toHaveProperty('refreshToken');
    });

    it('should return 401 for invalid credentials', async () => {
      jest.mocked(authService.login).mockRejectedValueOnce(
        new UnauthorizedError('Invalid email or password'),
      );

      const response = await request(app).post('/auth/login').send({
        email: testEmail,
        password: 'WrongPassword123!',
      });

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 400 for invalid email format', async () => {
      const response = await request(app).post('/auth/login').send({
        email: 'invalid-email',
        password: 'SecurePass123!',
      });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /auth/me', () => {
    let accessToken: string;

    beforeAll(async () => {
      accessToken = generateAccessToken('user-123', 'test@example.com', 'USER');
    });

    it('should return user profile with valid token', async () => {
      jest.mocked(authService.getUserProfile).mockResolvedValue({
        id: 'user-123',
        email: 'test@example.com',
        firstName: 'Test',
        lastName: 'User',
        isActive: true,
        role: 'USER',
        tenantId: null,
        mfaEnabled: false,
      });

      const response = await request(app)
        .get('/auth/me')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data).toHaveProperty('email');
    });

    it('should return 401 without token', async () => {
      const response = await request(app).get('/auth/me');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 401 with invalid token', async () => {
      const response = await request(app)
        .get('/auth/me')
        .set('Authorization', 'Bearer invalid-token');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const response = await request(app).get('/health');

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'ok');
      expect(response.body).toHaveProperty('timestamp');
    });
  });
});
