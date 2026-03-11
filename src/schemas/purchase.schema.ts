import { z } from 'zod';

const cartItemSchema = z.object({
  shopItem: z.object({ id: z.number().int().positive() }).passthrough(),
  quantity: z.number().int().min(1),
  addedAt:  z.union([z.string(), z.date()]),
});

export const purchaseBody = z.object({
  items:  z.array(cartItemSchema).min(1, 'Cart is empty.'),
  userId: z.string().min(1),
});
