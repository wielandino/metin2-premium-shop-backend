import { Request, Response } from 'express';
import prisma from '../lib/prisma';
import { addToJackpot } from '../services/jackpot.service';
import { checkAndCompleteMission, getMissionOffset, MISSION_THRESHOLDS } from '../services/jackpotMission.service';
import { getCurrentDate } from '../utils/date';
import { rollWeighted } from '../utils/random';
import { armorToSlots, calcEffectiveResist, calcSuccessChance, generateCombatLog } from '../utils/combat';
import { getOrCreateArmor } from './armor.controller';
import { parseId } from '../utils/params';
import {
  MetinType, CombatRound,
  MAX_HUNTS_PER_DAY, HUNT_JACKPOT_FREE, HUNT_JACKPOT_PAID,
  DAILY_ADDERS, DAILY_SWITCHERS,
  METIN_CONFIGS, WIN_LOOT_TABLES, PAID_WIN_LOOT_TABLES, CONSOLATION_LOOT,
  PLAYER_MAX_HP, getExtraHuntCost,
} from '../config/metinHunt.config';

export type { MetinType, CombatRound };

async function doResetHunts(userId: number, res: Response): Promise<void> {
  const today = getCurrentDate();

  const huntClaims      = await prisma.jackpotMissionClaim.findMany({
    where: { userId, claimDate: today, missionType: { in: ['hunt', 'bonus'] } },
  });
  const hadHuntMission  = huntClaims.some(c => c.missionType === 'hunt');
  const hadBonus        = huntClaims.some(c => c.missionType === 'bonus');
  const ticketsToRemove = (hadHuntMission ? 1 : 0) + (hadBonus ? 2 : 0);

  const jackpot = ticketsToRemove > 0
    ? await prisma.jackpot.findFirst({ where: { status: { in: ['active', 'pending'] } }, orderBy: { createdAt: 'desc' } })
    : null;

  const [{ count: deletedHunts }, { count: deletedExtras }] = await Promise.all([
    prisma.metinHunt.deleteMany({ where: { userId, huntDate: today } }),
    prisma.extraHuntPurchase.deleteMany({ where: { userId, purchaseDate: today } }),
    prisma.jackpotMissionOffset.deleteMany({ where: { userId, offsetDate: today, missionType: 'hunt' } }),
    hadHuntMission
      ? prisma.jackpotMissionClaim.deleteMany({ where: { userId, claimDate: today, missionType: { in: ['hunt', 'bonus'] } } })
      : Promise.resolve(),
    jackpot && ticketsToRemove > 0
      ? prisma.jackpotEntry.updateMany({ where: { jackpotId: jackpot.id, userId }, data: { tickets: { decrement: ticketsToRemove } } })
      : Promise.resolve(),
  ]);

  res.json({ success: true, data: { deletedHunts, deletedExtras, huntsRemaining: MAX_HUNTS_PER_DAY } });
}

export const hunt = async (req: Request, res: Response): Promise<void> => {
  const userId = req.user!.userId;
  const { metinType } = req.body as { metinType: MetinType };
  const today  = getCurrentDate();

  const [huntsToday, armor, extraPurchases] = await Promise.all([
    prisma.metinHunt.count({ where: { userId, huntDate: today } }),
    getOrCreateArmor(userId),
    prisma.extraHuntPurchase.count({ where: { userId, purchaseDate: today } }),
  ]);

  const totalAllowed = MAX_HUNTS_PER_DAY + extraPurchases;
  const isPaid       = huntsToday >= MAX_HUNTS_PER_DAY;

  if (huntsToday >= totalAllowed) {
    res.status(400).json({ success: false, message: 'No hunts remaining. Buy an extra hunt or come back tomorrow.' });
    return;
  }

  const cfg             = METIN_CONFIGS[metinType];
  const slots           = armorToSlots(armor);
  const effectiveResist = calcEffectiveResist(slots, cfg.elements);
  const successChance   = calcSuccessChance(metinType, effectiveResist);
  const playerWon       = Math.random() * 100 < successChance;
  const combatLog       = generateCombatLog(metinType, playerWon, slots);

  const baseWinLoot = rollWeighted(isPaid ? PAID_WIN_LOOT_TABLES[metinType] : WIN_LOOT_TABLES[metinType]);
  const paidScale   = isPaid ? 1.0 + Math.max(0, extraPurchases - 1) * 0.10 : 1.0;
  const loot = playerWon
    ? { type: baseWinLoot.type, amount: Math.ceil(baseWinLoot.amount * paidScale), label: baseWinLoot.label }
    : CONSOLATION_LOOT[metinType];

  const jackpotContribution    = isPaid ? HUNT_JACKPOT_PAID : HUNT_JACKPOT_FREE;
  const huntOffset             = await getMissionOffset(userId, today, 'hunt');
  const newHuntsTotalEffective = huntsToday + 1 - huntOffset;

  const [huntRecord, updatedUser] = await Promise.all([
    prisma.metinHunt.create({
      data: { userId, metinType, lootType: loot.type, lootAmount: loot.amount, huntDate: today, success: playerWon, isPaid, combatLog: JSON.stringify(combatLog) },
    }),
    prisma.user.update({
      where: { id: userId },
      data: {
        ...(loot.type === 'tickets' ? { tombolaTickets: { increment: loot.amount } } : {}),
        ...(loot.type === 'coins'   ? { yabbieCoins:    { increment: loot.amount } } : {}),
        ...(loot.type === 'dr'      ? { drBalance:      { increment: loot.amount } } : {}),
      },
    }),
    addToJackpot(jackpotContribution),
  ]);

  const missionResult = newHuntsTotalEffective >= MISSION_THRESHOLDS.hunt
    ? await checkAndCompleteMission(userId, today, 'hunt')
    : { missionCompleted: false, bonusAwarded: false, ticketsAwarded: 0, totalTicketsToday: 0 };

  const newHuntsTotal = huntsToday + 1;
  res.json({
    success: true,
    data: {
      metinType, playerWon, isPaid,
      effectiveResist:   Math.round(effectiveResist * 10) / 10,
      successChance:     Math.round(successChance),
      loot:              { type: loot.type, amount: loot.amount, label: loot.label },
      combatLog,
      metinMaxHp:        cfg.maxHp,
      playerMaxHp:       PLAYER_MAX_HP,
      huntsToday:        newHuntsTotal,
      huntsRemaining:    Math.max(0, totalAllowed - newHuntsTotal),
      nextExtraHuntCost: getExtraHuntCost(extraPurchases),
      newTicketCount:    updatedUser?.tombolaTickets ?? 0,
      newYabbieCoins:    updatedUser?.yabbieCoins    ?? 0,
      newDrBalance:      updatedUser?.drBalance      ?? 0,
      huntId:            huntRecord.id,
      jackpotContribution,
      mission: {
        huntMissionCompleted: missionResult.missionCompleted,
        bonusAwarded:         missionResult.bonusAwarded,
        ticketsAwarded:       missionResult.ticketsAwarded,
      },
    },
  });
};

export const buyExtraHunt = async (req: Request, res: Response): Promise<void> => {
  const userId = req.user!.userId;
  const today  = getCurrentDate();

  const [huntsToday, extraPurchases, user] = await Promise.all([
    prisma.metinHunt.count({ where: { userId, huntDate: today } }),
    prisma.extraHuntPurchase.count({ where: { userId, purchaseDate: today } }),
    prisma.user.findUnique({ where: { id: userId }, select: { yabbieCoins: true } }),
  ]);

  if (huntsToday < MAX_HUNTS_PER_DAY + extraPurchases) {
    res.status(400).json({ success: false, message: 'You still have hunts remaining – use them first.' });
    return;
  }

  const cost = getExtraHuntCost(extraPurchases);
  if (!user || user.yabbieCoins < cost) {
    res.status(400).json({ success: false, message: `Not enough Yabbie Coins. Required: ${cost} YM.` });
    return;
  }

  const newExtraPurchases = extraPurchases + 1;
  const isMilestone       = newExtraPurchases === 5;
  const MILESTONE_TICKETS = 10;

  const [, updatedUser] = await Promise.all([
    prisma.extraHuntPurchase.create({ data: { userId, purchaseDate: today, cost } }),
    prisma.user.update({
      where: { id: userId },
      data: { yabbieCoins: { decrement: cost }, ...(isMilestone ? { tombolaTickets: { increment: MILESTONE_TICKETS } } : {}) },
    }),
  ]);

  res.json({
    success: true,
    data: {
      cost,
      huntsRemaining:      1,
      extraHuntsPurchased: newExtraPurchases,
      nextExtraHuntCost:   getExtraHuntCost(newExtraPurchases),
      yabbieCoins:         updatedUser.yabbieCoins,
      bonusTickets:        isMilestone ? MILESTONE_TICKETS : 0,
    },
  });
};

export const getLootTables = (_req: Request, res: Response): void => {
  const tables = (Object.keys(WIN_LOOT_TABLES) as MetinType[]).map(type => {
    const entries     = WIN_LOOT_TABLES[type];
    const paidEntries = PAID_WIN_LOOT_TABLES[type];
    const total       = entries.reduce((s, e) => s + e.weight, 0);
    const paidTotal   = paidEntries.reduce((s, e) => s + e.weight, 0);
    const cfg         = METIN_CONFIGS[type];
    const toChance    = (e: typeof entries[number], t: number) =>
      ({ type: e.type, amount: e.amount, label: e.label, chance: Math.round((e.weight / t) * 100) });
    return {
      metinType: type, name: cfg.name, elements: cfg.elements, baseSuccessChance: cfg.baseSuccessChance,
      loot:     entries.map(e => toChance(e, total)),
      paidLoot: paidEntries.map(e => toChance(e, paidTotal)),
    };
  });
  res.json({ success: true, data: tables });
};

export const adminResetHunts = async (req: Request, res: Response): Promise<void> => {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }
  await doResetHunts(req.user.userId, res);
};

export const adminResetHuntsUser = async (req: Request, res: Response): Promise<void> => {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }
  const targetUserId = parseId(req.params.userId);
  if (targetUserId === null) { res.status(400).json({ success: false, message: 'Invalid user ID.' }); return; }
  await doResetHunts(targetUserId, res);
};

export const adminResetHuntsAll = async (req: Request, res: Response): Promise<void> => {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }
  const today = getCurrentDate();
  const [{ count: deletedHunts }, { count: deletedExtras }] = await Promise.all([
    prisma.metinHunt.deleteMany({ where: { huntDate: today } }),
    prisma.extraHuntPurchase.deleteMany({ where: { purchaseDate: today } }),
  ]);
  res.json({ success: true, data: { deletedHunts, deletedExtras } });
};

export const adminRefillArmor = async (req: Request, res: Response): Promise<void> => {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }
  const userId = req.user.userId;
  const armor  = await prisma.playerArmor.upsert({
    where:  { userId },
    update: { bonusAdders: DAILY_ADDERS, bonusSwitchers: DAILY_SWITCHERS },
    create: { userId, bonusAdders: DAILY_ADDERS, bonusSwitchers: DAILY_SWITCHERS },
  });
  res.json({ success: true, data: { bonusAdders: armor.bonusAdders, bonusSwitchers: armor.bonusSwitchers } });
};

export const adminGiveArmorAll = async (req: Request, res: Response): Promise<void> => {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }
  const { adders = 0, switchers = 0 } = req.body as { adders?: number; switchers?: number };
  if (adders < 0 || switchers < 0) { res.status(400).json({ success: false, message: 'Invalid amounts.' }); return; }

  const users = await prisma.user.findMany({ select: { id: true } });
  await Promise.all(users.map(u =>
    prisma.playerArmor.upsert({
      where:  { userId: u.id },
      update: { bonusAdders: { increment: adders }, bonusSwitchers: { increment: switchers } },
      create: { userId: u.id, bonusAdders: adders, bonusSwitchers: switchers },
    })
  ));
  res.json({ success: true, data: { affectedUsers: users.length } });
};

export const adminGiveArmorUser = async (req: Request, res: Response): Promise<void> => {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }
  const targetUserId = parseId(req.params.userId);
  const { adders = 0, switchers = 0 } = req.body as { adders?: number; switchers?: number };
  if (targetUserId === null || adders < 0 || switchers < 0) {
    res.status(400).json({ success: false, message: 'Invalid parameters.' }); return;
  }
  const armor = await prisma.playerArmor.upsert({
    where:  { userId: targetUserId },
    update: { bonusAdders: { increment: adders }, bonusSwitchers: { increment: switchers } },
    create: { userId: targetUserId, bonusAdders: adders, bonusSwitchers: switchers },
  });
  res.json({ success: true, data: { bonusAdders: armor.bonusAdders, bonusSwitchers: armor.bonusSwitchers } });
};
