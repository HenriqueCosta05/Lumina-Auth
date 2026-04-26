import { z } from 'zod';

// Password validation: at least 8 chars, uppercase, lowercase, number, special char
const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[!@#$%^&*(),.?":{}|<>]/, 'Password must contain at least one special character');

export const RegisterUserBodySchema = z.object({
  email: z.string().email('Invalid email format'),
  password: passwordSchema,
  firstName: z.string().optional(),
  lastName: z.string().optional(),
});

export const LoginUserBodySchema = z.object({
  email: z.string().email('Invalid email format'),
  password: z.string().min(1, 'Password is required'),
  mfaCode: z.string().regex(/^\d{6}$/, 'MFA code must be 6 digits').optional(),
});

export const SocialProviderSchema = z.enum(['GOOGLE', 'GITHUB', 'META']);

export const SocialLoginBodySchema = z.object({
  provider: SocialProviderSchema,
  idToken: z.string().min(1, 'Provider id token is required'),
  mfaCode: z.string().regex(/^\d{6}$/, 'MFA code must be 6 digits').optional(),
});

export const RefreshTokenBodySchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const LogoutBodySchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const MfaEnableBodySchema = z.object({
  code: z.string().regex(/^\d{6}$/, 'MFA code must be 6 digits'),
});

export const MfaDisableBodySchema = z.object({
  code: z.string().regex(/^\d{6}$/, 'MFA code must be 6 digits'),
});

export const SessionIdParamsSchema = z.object({
  id: z.string().min(1, 'Session id is required'),
});

// Inferred DTO types
export type RegisterUserBodyDto = z.infer<typeof RegisterUserBodySchema>;
export type LoginUserBodyDto = z.infer<typeof LoginUserBodySchema>;
export type SocialProviderDto = z.infer<typeof SocialProviderSchema>;
export type SocialLoginBodyDto = z.infer<typeof SocialLoginBodySchema>;
export type RefreshTokenBodyDto = z.infer<typeof RefreshTokenBodySchema>;
export type LogoutBodyDto = z.infer<typeof LogoutBodySchema>;
export type MfaEnableBodyDto = z.infer<typeof MfaEnableBodySchema>;
export type MfaDisableBodyDto = z.infer<typeof MfaDisableBodySchema>;
export type SessionIdParamsDto = z.infer<typeof SessionIdParamsSchema>;

// Response DTOs
export interface AuthResponseDto {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    firstName?: string | null;
    lastName?: string | null;
  };
}

export interface UserDto {
  id: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  isActive: boolean;
  role: 'USER' | 'ADMIN';
  tenantId?: string | null;
  mfaEnabled?: boolean;
}

export interface SessionContextDto {
  deviceName?: string;
  userAgent?: string;
  ipHash?: string;
}

export interface SessionDto {
  id: string;
  deviceName?: string | null;
  userAgent?: string | null;
  ipHash?: string | null;
  lastSeenAt?: string | null;
  revokedAt?: string | null;
  createdAt: string;
}

export interface MfaSetupDto {
  secret: string;
  otpauthUri: string;
}

export interface GdprExportDto {
  user: UserDto;
  sessions: SessionDto[];
  socialAccounts: Array<{
    provider: SocialProviderDto;
    email?: string | null;
    createdAt: string;
  }>;
  apiKeys: Array<{
    id: string;
    name: string;
    createdAt: string;
    revokedAt?: string | null;
  }>;
}
