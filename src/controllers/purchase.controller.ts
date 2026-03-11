import { Request, Response } from 'express';
import prisma from '../lib/prisma';
import type { CartItem } from '../models/Cart';
import { getOrCreateDailyDeal } from '../services/dailyDeal.service';
import { getStreakBonusPercent, getAdminYabbieBonusPercent } from '../services/loginStreak.service';
import { addToJackpot, hasActiveJackpotBuff } from '../services/jackpot.service';
import { checkAndCompleteMission, getMissionOffset, MISSION_THRESHOLDS } from '../services/jackpotMission.service';
import { getCurrentDate, startOfDay } from '../utils/date';
import { parseFeatures } from '../utils/shopItem';
import { parseId } from '../utils/params';

const JACKPOT_RATE     = 0.075;
const YABBIE_COINS_RATE = 0.1;

const REWARD_TIERS = {
  LOW:     { minPrice: 0,   maxPrice: 20,       ticket: 0.08, drVoucher: 0.05 },
  MEDIUM:  { minPrice: 20,  maxPrice: 50,        ticket: 0.10, drVoucher: 0.10 },
  HIGH:    { minPrice: 50,  maxPrice: 100,       ticket: 0.12, drVoucher: 0.15 },
  PREMIUM: { minPrice: 100, maxPrice: Infinity,  ticket: 0.15, drVoucher: 0.20 },
} as const;

const DR_AMOUNTS = {
  CHEAP:     [10, 25] as const,
  MEDIUM:    [25, 50] as const,
  EXPENSIVE: [50, 100] as const,
};

const getTierChances = (price: number) => {
  if (price < REWARD_TIERS.MEDIUM.minPrice)  return REWARD_TIERS.LOW;
  if (price < REWARD_TIERS.HIGH.minPrice)    return REWARD_TIERS.MEDIUM;
  if (price < REWARD_TIERS.PREMIUM.minPrice) return REWARD_TIERS.HIGH;
  return REWARD_TIERS.PREMIUM;
};

const getDRAmount = (price: number): number => {
  const pool = price < 30 ? DR_AMOUNTS.CHEAP : price < 80 ? DR_AMOUNTS.MEDIUM : DR_AMOUNTS.EXPENSIVE;
  return pool[Math.floor(Math.random() * pool.length)];
};

export const processPurchase = async (req: Request, res: Response): Promise<void> => {
  const { items, userId } = req.body as { items: CartItem[]; userId?: string };

  const numericId = parseId(userId);
  const dbUser    = numericId !== null ? await prisma.user.findUnique({ where: { id: numericId } }) : null;
  if (!dbUser) {
    res.status(404).json({ success: false, message: 'User not found.' });
    return;
  }

  const dbItems   = await prisma.shopItem.findMany({ where: { id: { in: items.map(i => i.shopItem.id) } } });
  const dbItemMap = new Map(dbItems.map(i => [i.id, i]));

  const tombolaOnlyItem = dbItems.find(i => i.isTombolaOnly);
  if (tombolaOnlyItem) {
    res.status(400).json({ success: false, message: `"${tombolaOnlyItem.name}" can only be obtained via Tombola.` });
    return;
  }

  const totalDR = items.reduce((sum, item) => {
    const price = dbItemMap.get(item.shopItem.id)?.price ?? item.shopItem.price;
    return sum + price * item.quantity;
  }, 0);

  if (dbUser.drBalance < totalDR) {
    res.status(400).json({ success: false, message: 'Insufficient DR balance.' });
    return;
  }

  const today      = getCurrentDate();
  const dailyDeal  = await getOrCreateDailyDeal();
  const hasItemInCart = dailyDeal !== null && items.some(i => i.shopItem.id === dailyDeal.shopItemId);

  const alreadyClaimed = hasItemInCart
    ? await prisma.dailyDealClaim.findUnique({
        where: { dailyDealId_userId: { dailyDealId: dailyDeal!.id, userId: dbUser.id } },
      })
    : null;

  const hasDailyDeal = hasItemInCart && !alreadyClaimed;
  const hasBuff      = hasDailyDeal ? await hasActiveJackpotBuff(dbUser.id, today) : false;
  const dealBonus    = hasDailyDeal ? dailyDeal!.bonusYabbieCoins * (hasBuff ? 2 : 1) : 0;

  const [streakBonusPercent, adminBonusPercent] = await Promise.all([
    getStreakBonusPercent(dbUser.id),
    getAdminYabbieBonusPercent(),
  ]);
  const effectiveYabbieRate = YABBIE_COINS_RATE + streakBonusPercent / 100 + adminBonusPercent / 100;

  let totalYabbieCoins = 0;
  let tombolaTickets   = 0;
  const drVouchers: Record<number, number> = {};

  items.forEach(item => {
    const dbItem  = dbItemMap.get(item.shopItem.id);
    const price   = dbItem ? dbItem.price : item.shopItem.price;
    const chances = getTierChances(price);

    totalYabbieCoins += Math.max(1, Math.ceil(price * effectiveYabbieRate)) * item.quantity;

    const rolls = 1 + Math.floor(item.quantity / 10);
    for (let i = 0; i < rolls; i++) {
      const roll       = Math.random();
      let   cumulative = 0;

      cumulative += chances.ticket;
      if (roll < cumulative) { tombolaTickets++; continue; }

      cumulative += chances.drVoucher;
      if (roll < cumulative) {
        const amount = getDRAmount(price);
        drVouchers[amount] = (drVouchers[amount] || 0) + 1;
      }
    }
  });

  const purchase = await prisma.purchase.create({
    data: {
      userId: dbUser.id,
      totalYabbieCoins,
      totalDR,
      items: {
        create: items.map(i => ({
          shopItemId: i.shopItem.id,
          quantity:   i.quantity,
          addedAt:    new Date(i.addedAt),
        })),
      },
      rewards: {
        create: [
          ...(tombolaTickets > 0 ? [{
            type:        'tombola_ticket',
            amount:      tombolaTickets,
            description: `${tombolaTickets}x Tombola-Ticket${tombolaTickets > 1 ? 's' : ''}`,
          }] : []),
          ...Object.entries(drVouchers).map(([amount, count]) => ({
            type:        'dr_voucher',
            amount:      Number(amount) * count,
            description: `${count}x ${amount} DR Gutschein${count > 1 ? 'e' : ''}`,
          })),
          {
            type:        'yabbie_coins',
            amount:      totalYabbieCoins,
            description: `${totalYabbieCoins} Yabbie-Münzen`,
          },
          ...(dealBonus > 0 ? [{
            type:        'yabbie_coins',
            amount:      dealBonus,
            description: hasBuff
              ? `Daily Deal Bonus (×2 Jackpot-Buff): +${dealBonus} Yabbie-Münzen`
              : `Daily Deal Bonus: +${dealBonus} Yabbie-Münzen`,
          }] : []),
        ],
      },
    },
    include: { rewards: { include: { shopItem: true } } },
  });

  const totalDRVoucherAmount = Object.entries(drVouchers).reduce(
    (sum, [amount, count]) => sum + Number(amount) * count, 0
  );

  await prisma.user.update({
    where: { id: dbUser.id },
    data: {
      drBalance:      { increment: totalDRVoucherAmount - totalDR },
      yabbieCoins:    { increment: totalYabbieCoins + dealBonus },
      tombolaTickets: { increment: tombolaTickets },
    },
  });

  if (hasDailyDeal && dailyDeal) {
    await prisma.dailyDealClaim.create({ data: { dailyDealId: dailyDeal.id, userId: dbUser.id } });
  }

  const jackpotContribution = Math.round(totalDR * JACKPOT_RATE * 100) / 100;
  const todayStart          = startOfDay(today);

  const [, drSpentResult, shopOffset] = await Promise.all([
    addToJackpot(jackpotContribution),
    prisma.purchase.aggregate({
      where: { userId: dbUser.id, createdAt: { gte: todayStart } },
      _sum:  { totalDR: true },
    }),
    getMissionOffset(dbUser.id, today, 'shop'),
  ]);

  const drSpentToday = (drSpentResult._sum.totalDR ?? 0) - shopOffset;
  const missionResult = drSpentToday >= MISSION_THRESHOLDS.shop
    ? await checkAndCompleteMission(dbUser.id, today, 'shop')
    : { missionCompleted: false, bonusAwarded: false, ticketsAwarded: 0 };

  const rewards = purchase.rewards.map(r => ({
    type:        r.type,
    amount:      r.amount ?? undefined,
    description: r.description,
    item:        r.shopItem ? parseFeatures(r.shopItem) : undefined,
  }));

  res.json({
    success: true,
    data: {
      purchaseId:      purchase.id,
      purchasedItems:  items,
      rewards,
      totalYabbieCoins,
      jackpotContribution,
      mission: {
        shopMissionCompleted: missionResult.missionCompleted,
        bonusAwarded:         missionResult.bonusAwarded,
        ticketsAwarded:       missionResult.ticketsAwarded,
      },
    },
  });
};
