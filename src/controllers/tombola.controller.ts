import { Request, Response } from 'express';
import prisma from '../lib/prisma';
import type { TombolaTier } from '../models/TombolaItem';
import { getOrCreateDailyDeal } from '../services/dailyDeal.service';
import { getStreakBonusPercent, getAdminYabbieBonusPercent } from '../services/loginStreak.service';
import { addToJackpot, hasActiveJackpotBuff } from '../services/jackpot.service';
import { checkAndCompleteMission, getMissionOffset, MISSION_THRESHOLDS } from '../services/jackpotMission.service';
import { getCurrentDate, startOfDay } from '../utils/date';
import { rollWeighted } from '../utils/random';
import { parseFeatures } from '../utils/shopItem';
import { parseId } from '../utils/params';

const TOMBOLA_JACKPOT: Record<number, number> = { 1: 3, 2: 6, 3: 10 };
const YABBIE_COINS_RATE = 0.1;

function getDealReplacementIndex(date: string, tier: number, count: number): number {
  let hash = 5381;
  const str = `${date}-${tier}`;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash + str.charCodeAt(i)) >>> 0;
  }
  return hash % count;
}

type DealWithShop = Awaited<ReturnType<typeof getOrCreateDailyDeal>>;

async function fetchItemsWithDeal(tierNum: number, userId: number) {
  const items = await prisma.tombolaItem.findMany({
    where:   { tier: tierNum },
    include: { shopItem: true },
  });

  type Item = (typeof items)[number] & { isDailyDeal: boolean };
  const base: Item[] = items.map(i => ({ ...i, isDailyDeal: false }));
  const noReplace = { items: base, deal: null as DealWithShop };

  if ((tierNum !== 2 && tierNum !== 3) || base.length === 0) return noReplace;

  const deal = await getOrCreateDailyDeal();
  if (!deal) return noReplace;

  const claim = await prisma.dailyDealClaim.findUnique({
    where: { dailyDealId_userId: { dailyDealId: deal.id, userId } },
  });
  if (!claim) return noReplace;

  const existingDealSlot = base.find(i => !i.isPenalty && i.shopItemId === deal.shopItemId);

  if (existingDealSlot) {
    return {
      items: base.map(item =>
        item.id === existingDealSlot.id ? { ...item, isDailyDeal: true } : item
      ),
      deal,
    };
  }

  const eligibleItems = base.filter(i => !i.isPenalty);
  if (eligibleItems.length === 0) return noReplace;

  const replaceIdx = getDealReplacementIndex(deal.date, tierNum, eligibleItems.length);
  const targetId   = eligibleItems[replaceIdx].id;

  return {
    items: base.map(item =>
      item.id === targetId ? { ...item, shopItem: deal.shopItem, isDailyDeal: true } : item
    ),
    deal,
  };
}

export const getTombolaItems = async (req: Request, res: Response): Promise<void> => {
  const tier = Number(req.params.tier);
  const { items } = await fetchItemsWithDeal(tier, req.user!.userId);

  res.json({
    success: true,
    data: items.map(item => ({
      ...item,
      shopItem: item.shopItem ? parseFeatures(item.shopItem) : null,
    })),
  });
};

export const spin = async (req: Request, res: Response): Promise<void> => {
  const { tier, userId, forceItemId } = req.body as { tier: TombolaTier; userId?: string; forceItemId?: number };
  const tierNum   = Number(tier);
  const numericId = parseId(userId);
  const user      = numericId !== null ? await prisma.user.findUnique({ where: { id: numericId } }) : null;

  if (!user) {
    res.status(404).json({ success: false, message: 'User not found.' });
    return;
  }

  if (user.tombolaTickets < tierNum) {
    res.status(400).json({ success: false, message: `Not enough tickets (required: ${tierNum}, available: ${user.tombolaTickets}).` });
    return;
  }

  const { items, deal } = await fetchItemsWithDeal(tierNum, user.id);

  if (items.length === 0) {
    res.status(404).json({ success: false, message: 'No tombola items for this tier.' });
    return;
  }

  const forcedItem = (forceItemId && req.user?.isAdmin)
    ? items.find(i => i.id === forceItemId) ?? null
    : null;
  const result = forcedItem ?? rollWeighted(items);

  const today = getCurrentDate();
  const drVoucherAmount = result.shopItem?.drVoucherAmount ?? null;

  const [streakBonusPercent, adminBonusPercent, hasBuff] = await Promise.all([
    getStreakBonusPercent(user.id),
    getAdminYabbieBonusPercent(),
    (result.isDailyDeal && deal) ? hasActiveJackpotBuff(user.id, today) : Promise.resolve(false),
  ]);

  const effectiveYabbieRate = YABBIE_COINS_RATE + streakBonusPercent / 100 + adminBonusPercent / 100;
  const yabbieCoinsEarned   = result.shopItem && !result.isPenalty
    ? Math.max(1, Math.ceil(result.shopItem.price * effectiveYabbieRate))
    : 0;
  const dailyDealBonus   = (result.isDailyDeal && deal) ? deal.bonusYabbieCoins * (hasBuff ? 2 : 1) : 0;
  const totalYabbieCoins = yabbieCoinsEarned + dailyDealBonus;

  const jackpotContribution = TOMBOLA_JACKPOT[tierNum] ?? 0;

  const [updatedUser, spinRecord] = await Promise.all([
    prisma.user.update({
      where: { id: user.id },
      data: {
        tombolaTickets: { decrement: tierNum },
        ...(drVoucherAmount    ? { drBalance:   { increment: drVoucherAmount  } } : {}),
        ...(totalYabbieCoins > 0 ? { yabbieCoins: { increment: totalYabbieCoins } } : {}),
      },
    }),
    prisma.tombolaSpin.create({
      data:    { userId: user.id, tier: tierNum, tombolaItemId: result.id },
      include: { tombolaItem: { include: { shopItem: true } } },
    }),
    addToJackpot(jackpotContribution),
  ]);

  const todayStart = startOfDay(today);
  const [ticketsSpentTodayResult, tombolaOffset] = await Promise.all([
    prisma.tombolaSpin.aggregate({
      where: { userId: user.id, createdAt: { gte: todayStart } },
      _sum:  { tier: true },
    }),
    getMissionOffset(user.id, today, 'tombola'),
  ]);
  const ticketsSpentToday = (ticketsSpentTodayResult._sum.tier ?? 0) - tombolaOffset;

  const missionResult = ticketsSpentToday >= MISSION_THRESHOLDS.tombola
    ? await checkAndCompleteMission(user.id, today, 'tombola')
    : { missionCompleted: false, bonusAwarded: false, ticketsAwarded: 0 };

  // When the result is the daily deal slot, return its shop item instead of the replaced original.
  const responseShopItem = result.isDailyDeal && result.shopItem
    ? parseFeatures(result.shopItem)
    : spinRecord.tombolaItem.shopItem
      ? parseFeatures(spinRecord.tombolaItem.shopItem)
      : null;

  res.json({
    success: true,
    data: {
      item: {
        ...spinRecord.tombolaItem,
        shopItem:    responseShopItem,
        isDailyDeal: result.isDailyDeal,
      },
      timestamp:      spinRecord.createdAt,
      newTicketCount: updatedUser.tombolaTickets,
      ...(drVoucherAmount      ? { drCredited: drVoucherAmount }   : {}),
      ...(yabbieCoinsEarned > 0 ? { yabbieCoinsEarned }            : {}),
      ...(dailyDealBonus > 0    ? { dailyDealBonus }               : {}),
      jackpotContribution,
      mission: {
        tombolaMissionCompleted: missionResult.missionCompleted,
        bonusAwarded:            missionResult.bonusAwarded,
        ticketsAwarded:          missionResult.ticketsAwarded,
      },
    },
  });
};
