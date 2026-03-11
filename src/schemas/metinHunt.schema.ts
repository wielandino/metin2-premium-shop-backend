import { z } from 'zod';

export const huntBody = z.object({
  metinType: z.enum(['feuer', 'eis', 'donner']),
});

export const armorSlotBody = z.object({
  slotIndex: z.number().int().min(0).max(3),
});

export const giveArmorBody = z.object({
  adders:    z.number().int().min(0).optional().default(0),
  switchers: z.number().int().min(0).optional().default(0),
});
