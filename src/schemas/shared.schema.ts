import { z } from 'zod';

const numericString = z.string().regex(/^\d+$/, 'Must be a numeric ID');

export const userIdParam   = z.object({ userId:     numericString });
export const itemIdParam   = z.object({ itemId:     numericString });
export const categoryIdParam = z.object({ categoryId: numericString });
