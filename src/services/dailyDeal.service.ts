import prisma from '../lib/prisma';
import { getCurrentDate } from '../utils/date';

export const DAILY_DEAL_BONUS = 150;

export async function getOrCreateDailyDeal() {
  const today = getCurrentDate();

  const existing = await prisma.dailyDeal.findUnique({
    where: { date: today },
    include: { shopItem: true },
  });
  if (existing) return existing;

  const items = await prisma.shopItem.findMany({ where: { isTombolaOnly: false } });
  if (items.length === 0) return null;

  const pick = items[Math.floor(Math.random() * items.length)];

  return prisma.dailyDeal.create({
    data: { date: today, shopItemId: pick.id, bonusYabbieCoins: DAILY_DEAL_BONUS },
    include: { shopItem: true },
  });
}

export async function getUserDailyDealStatus(userId: number): Promise<{
  discovered: boolean;
  shopItemId: number | null;
  bonus: number | null;
}> {
  const today = getCurrentDate();
  const deal = await prisma.dailyDeal.findUnique({
    where: { date: today },
    include: { claims: { where: { userId } } },
  });

  if (!deal) return { discovered: false, shopItemId: null, bonus: null };

  const discovered = deal.claims.length > 0;
  return {
    discovered,
    shopItemId: discovered ? deal.shopItemId : null,
    bonus: discovered ? deal.bonusYabbieCoins : null,
  };
}
