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
});

export const RefreshTokenBodySchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const LogoutBodySchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

// Inferred DTO types
export type RegisterUserBodyDto = z.infer<typeof RegisterUserBodySchema>;
export type LoginUserBodyDto = z.infer<typeof LoginUserBodySchema>;
export type RefreshTokenBodyDto = z.infer<typeof RefreshTokenBodySchema>;
export type LogoutBodyDto = z.infer<typeof LogoutBodySchema>;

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
}
