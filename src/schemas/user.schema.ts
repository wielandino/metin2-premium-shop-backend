import { z } from 'zod';

export const addAmountBody = z.object({
  amount: z.number().int().positive(),
});
