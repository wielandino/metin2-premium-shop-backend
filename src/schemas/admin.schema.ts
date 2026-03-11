import { z } from 'zod';

const userBalanceFields = z.object({
  drBalance:      z.number().nonnegative().optional(),
  tombolaTickets: z.number().int().nonnegative().optional(),
  yabbieCoins:    z.number().int().nonnegative().optional(),
});

const requireAtLeastOne = (data: z.infer<typeof userBalanceFields>) =>
  data.drBalance !== undefined || data.tombolaTickets !== undefined || data.yabbieCoins !== undefined;

const userBalanceBody = userBalanceFields.refine(requireAtLeastOne, {
  message: 'At least one field must be provided.',
});

export const updateUserBalanceBody = userBalanceBody;
export const updateUserByIdBody    = userBalanceBody;

export const bulkUpdateBody = z
  .object({
    field:     z.enum(['yabbieCoins', 'drBalance', 'tombolaTickets']),
    operation: z.enum(['add', 'remove']),
    amount:    z.number().positive().finite(),
  })
  .superRefine((data, ctx) => {
    if (data.field !== 'drBalance' && !Number.isInteger(data.amount)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['amount'],
        message: 'Must be an integer.',
      });
    }
  });

export const setStreakDayBody = z.object({
  streakDay: z.number().int().min(1),
});

export const setYabbieBonusBody = z.object({
  percent: z.number().nonnegative().finite(),
});

const itemBodyBase = z.object({
  name:                     z.string().min(1, 'Name is required.'),
  price:                    z.number().nonnegative(),
  imageName:                z.string().min(1, 'Image name is required.'),
  maxQuantity:              z.number().int().min(1, 'Invalid max quantity.'),
  quantityPercentDelimeter: z.number().optional(),
  description:              z.string().optional(),
  features:                 z.array(z.string()).optional(),
  isNew:                    z.boolean().optional(),
  isHot:                    z.boolean().optional(),
  isTombolaOnly:            z.boolean().optional(),
  drVoucherAmount:          z.number().positive().nullable().optional(),
  categoryId:               z.number().int().positive().nullable().optional(),
});

export const createItemBody = itemBodyBase;
export const updateItemBody = itemBodyBase.partial();

const categoryBodyBase = z.object({
  name:        z.string().min(1, 'Name is required.'),
  iconName:    z.string().optional(),
  description: z.string().optional(),
  parentId:    z.number().int().positive().nullable().optional(),
});

export const createCategoryBody = categoryBodyBase;
export const updateCategoryBody = categoryBodyBase.partial();

export const createAccessCodeBody = z.object({
  code:    z.string().min(4, 'Code must be at least 4 characters.'),
  isAdmin: z.boolean().optional(),
});

export const categoryIdQuery = z.object({
  categoryId: z.string().regex(/^\d+$/).optional(),
});
