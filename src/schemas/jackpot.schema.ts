import { z } from 'zod';

export const ackBody = z.object({
  jackpotId: z.number().int().positive(),
});
