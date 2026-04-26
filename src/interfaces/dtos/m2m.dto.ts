import { z } from 'zod';

export const M2mTokenBodySchema = z.object({
  clientId: z.string().min(1, 'clientId is required'),
  clientSecret: z.string().min(1, 'clientSecret is required'),
  scope: z.string().optional(),
});

export const CreateM2mClientBodySchema = z.object({
  name: z.string().trim().min(3).max(120),
  tenantId: z.string().optional(),
  scopes: z.array(z.string().trim().min(1)).default([]),
});

export type M2mTokenBodyDto = z.infer<typeof M2mTokenBodySchema>;
export type CreateM2mClientBodyDto = z.infer<typeof CreateM2mClientBodySchema>;
