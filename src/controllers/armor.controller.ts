import { Request, Response } from 'express';
import prisma from '../lib/prisma';
import {
  DAILY_ADDERS, DAILY_SWITCHERS, BONUS_ADD_FAIL_CHANCE, ADDERS_PER_SWITCHER,
  getExtraHuntCost, MAX_HUNTS_PER_DAY,
} from '../config/metinHunt.config';
import { armorToSlots, randomResist } from '../utils/combat';
import { getCurrentDate } from '../utils/date';

export async function getOrCreateArmor(userId: number) {
  return prisma.playerArmor.upsert({
    where:  { userId },
    update: {},
    create: { userId },
  });
}

export const getArmorStatus = async (req: Request, res: Response): Promise<void> => {
  const userId = req.user!.userId;
  const today  = getCurrentDate();

  const [armor, huntsToday, claimed, extraPurchases, user] = await Promise.all([
    getOrCreateArmor(userId),
    prisma.metinHunt.count({ where: { userId, huntDate: today } }),
    prisma.dailyArmorClaim.findUnique({ where: { userId_claimDate: { userId, claimDate: today } } }),
    prisma.extraHuntPurchase.count({ where: { userId, purchaseDate: today } }),
    prisma.user.findUnique({ where: { id: userId }, select: { yabbieCoins: true } }),
  ]);

  res.json({
    success: true,
    data: {
      armor: {
        slots:          armorToSlots(armor),
        bonusAdders:    armor.bonusAdders,
        bonusSwitchers: armor.bonusSwitchers,
      },
      dailyClaim: {
        claimed:   !!claimed,
        adders:    DAILY_ADDERS,
        switchers: DAILY_SWITCHERS,
      },
      hunt: {
        huntsToday,
        huntsRemaining:      Math.max(0, MAX_HUNTS_PER_DAY + extraPurchases - huntsToday),
        maxHuntsPerDay:      MAX_HUNTS_PER_DAY,
        extraHuntsPurchased: extraPurchases,
        nextExtraHuntCost:   getExtraHuntCost(extraPurchases),
        yabbieCoins:         user?.yabbieCoins ?? 0,
      },
    },
  });
};

export const claimDailyItems = async (req: Request, res: Response): Promise<void> => {
  const userId = req.user!.userId;
  const today  = getCurrentDate();

  const existing = await prisma.dailyArmorClaim.findUnique({
    where: { userId_claimDate: { userId, claimDate: today } },
  });
  if (existing) {
    res.status(400).json({ success: false, message: 'Daily reward already claimed.' });
    return;
  }

  const [, armor] = await Promise.all([
    prisma.dailyArmorClaim.create({ data: { userId, claimDate: today } }),
    prisma.playerArmor.upsert({
      where:  { userId },
      update: { bonusAdders: { increment: DAILY_ADDERS }, bonusSwitchers: { increment: DAILY_SWITCHERS } },
      create: { userId, bonusAdders: DAILY_ADDERS, bonusSwitchers: DAILY_SWITCHERS },
    }),
  ]);

  res.json({
    success: true,
    data: { addersGiven: DAILY_ADDERS, switchersGiven: DAILY_SWITCHERS, bonusAdders: armor.bonusAdders, bonusSwitchers: armor.bonusSwitchers },
  });
};

export const addBonus = async (req: Request, res: Response): Promise<void> => {
  const userId     = req.user!.userId;
  const { slotIndex } = req.body as { slotIndex: number };
  const armor      = await getOrCreateArmor(userId);

  if (armor.bonusAdders <= 0) {
    res.status(400).json({ success: false, message: 'No bonus adders remaining.' });
    return;
  }
  if (armorToSlots(armor)[slotIndex].type !== null) {
    res.status(400).json({ success: false, message: 'Slot already occupied – use a bonus switcher.' });
    return;
  }

  if (Math.random() < BONUS_ADD_FAIL_CHANCE) {
    const updated = await prisma.playerArmor.update({ where: { userId }, data: { bonusAdders: { decrement: 1 } } });
    res.json({ success: true, data: { result: 'failed', message: 'Bonus adder failed!', bonusAdders: updated.bonusAdders, bonusSwitchers: updated.bonusSwitchers } });
    return;
  }

  const { type: newType, value: newValue } = randomResist();
  const updated = await prisma.playerArmor.update({
    where: { userId },
    data: { bonusAdders: { decrement: 1 }, [`slot${slotIndex}Type`]: newType, [`slot${slotIndex}Value`]: newValue },
  });

  res.json({ success: true, data: { result: 'success', slot: slotIndex, resistType: newType, resistValue: newValue, bonusAdders: updated.bonusAdders, bonusSwitchers: updated.bonusSwitchers } });
};

export const switchBonus = async (req: Request, res: Response): Promise<void> => {
  const userId     = req.user!.userId;
  const { slotIndex } = req.body as { slotIndex: number };
  const armor      = await getOrCreateArmor(userId);

  if (armor.bonusSwitchers <= 0) {
    res.status(400).json({ success: false, message: 'No bonus switchers remaining.' });
    return;
  }
  const slots = armorToSlots(armor);
  if (slots[slotIndex].type === null) {
    res.status(400).json({ success: false, message: 'Slot is empty – use a bonus adder first.' });
    return;
  }

  const oldType = slots[slotIndex].type;
  const { type: newType, value: newValue } = randomResist();
  const updated = await prisma.playerArmor.update({
    where: { userId },
    data: { bonusSwitchers: { decrement: 1 }, [`slot${slotIndex}Type`]: newType, [`slot${slotIndex}Value`]: newValue },
  });

  res.json({ success: true, data: { slot: slotIndex, oldType, newType, newValue, bonusAdders: updated.bonusAdders, bonusSwitchers: updated.bonusSwitchers } });
};

export const convertAddersToSwitcher = async (req: Request, res: Response): Promise<void> => {
  const userId = req.user!.userId;
  const armor  = await getOrCreateArmor(userId);

  if (armor.bonusAdders < ADDERS_PER_SWITCHER) {
    res.status(400).json({ success: false, message: `Not enough bonus adders. Need ${ADDERS_PER_SWITCHER} adders for 1 switcher.` });
    return;
  }

  const updated = await prisma.playerArmor.update({
    where: { userId },
    data:  { bonusAdders: { decrement: ADDERS_PER_SWITCHER }, bonusSwitchers: { increment: 1 } },
  });

  res.json({ success: true, data: { addersSpent: ADDERS_PER_SWITCHER, switchersGained: 1, bonusAdders: updated.bonusAdders, bonusSwitchers: updated.bonusSwitchers } });
};
