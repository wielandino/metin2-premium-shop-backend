import { z } from 'zod';

export const tierParam = z.object({
  tier: z.enum(['1', '2', '3']),
});

export const spinBody = z.object({
  tier:        z.union([z.literal(1), z.literal(2), z.literal(3)]),
  userId:      z.string().min(1),
  forceItemId: z.number().int().positive().optional(),
});
