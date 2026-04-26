import { z } from 'zod';

export const AdminListUsersQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});

export const AdminUserIdParamsSchema = z.object({
  id: z.string().min(1, 'User id is required'),
});

export const AdminSetUserStatusBodySchema = z.object({
  isActive: z.boolean(),
});

export const AdminLockUserBodySchema = z.object({
  minutes: z.number().int().positive().max(24 * 60).default(15),
  reason: z.string().trim().min(3).max(255).default('Admin lock'),
});

export const TenantPolicyBodySchema = z.object({
  allowEmailPassword: z.boolean(),
  allowSocialLogin: z.boolean(),
  requireMfa: z.boolean(),
  allowM2m: z.boolean(),
  allowApiKeys: z.boolean(),
});

export type AdminListUsersQueryDto = z.infer<typeof AdminListUsersQuerySchema>;
export type AdminUserIdParamsDto = z.infer<typeof AdminUserIdParamsSchema>;
export type AdminSetUserStatusBodyDto = z.infer<typeof AdminSetUserStatusBodySchema>;
export type AdminLockUserBodyDto = z.infer<typeof AdminLockUserBodySchema>;
export type TenantPolicyBodyDto = z.infer<typeof TenantPolicyBodySchema>;
