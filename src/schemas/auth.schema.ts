import { z } from 'zod';

export const loginBody = z.object({
  code: z.string().min(1, 'Code is required.'),
});

export const registerBody = z.object({
  code: z.string().min(1, 'Code is required.'),
  name: z.string().min(2, 'Name must be at least 2 characters.'),
});
