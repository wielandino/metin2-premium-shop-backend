import { Request, Response } from 'express';
import prisma from '../lib/prisma';
import { getOrCreateDailyDeal } from '../services/dailyDeal.service';
import { drawJackpotWinner, grantJackpotBuff } from '../services/jackpot.service';
import { getCurrentDate, startOfDay, isoWeek } from '../utils/date';
import { parseId } from '../utils/params';

export async function getAdminJackpotUser(req: Request, res: Response): Promise<void> {
  const userId = parseId(req.params.userId);
  if (userId === null) { res.status(400).json({ success: false, message: 'Invalid user ID.' }); return; }

  const today = getCurrentDate();

  const jackpot = await prisma.jackpot.findFirst({
    where:   { status: { in: ['active', 'pending'] } },
    orderBy: { createdAt: 'desc' },
    include: { entries: { where: { userId } } },
  });

  const { weekNumber, year } = jackpot ? jackpot : isoWeek(new Date());

  const [claims, buff] = await Promise.all([
    prisma.jackpotMissionClaim.findMany({ where: { userId, claimDate: today } }),
    prisma.jackpotBuff.findFirst({ where: { userId, validDate: today } }),
  ]);

  const completed = new Set(claims.map(c => c.missionType));
  res.json({
    success: true,
    data: {
      tickets: jackpot?.entries[0]?.tickets ?? 0,
      weekNumber,
      year,
      missions: {
        hunt:    completed.has('hunt'),
        tombola: completed.has('tombola'),
        shop:    completed.has('shop'),
        bonus:   completed.has('bonus'),
      },
      hasBuff:       buff !== null,
      buffValidDate: buff?.validDate ?? null,
    },
  });
}

export async function getAdminActiveBuffs(_req: Request, res: Response): Promise<void> {
  const today = getCurrentDate();
  const buffs = await prisma.jackpotBuff.findMany({
    where:   { validDate: today },
    include: { user: { select: { id: true, username: true } } },
  });
  res.json({
    success: true,
    data: {
      buffs: buffs.map(b => ({ userId: b.userId, username: b.user.username, validDate: b.validDate })),
    },
  });
}

export async function adminRemoveJackpotBuff(req: Request, res: Response): Promise<void> {
  const userId = parseId(req.params.userId);
  if (userId === null) { res.status(400).json({ success: false, message: 'Invalid user ID.' }); return; }

  const result = await prisma.jackpotBuff.deleteMany({ where: { userId, validDate: getCurrentDate() } });
  res.json({ success: true, data: { removed: result.count > 0 } });
}

export async function adminResetDailyDealClaim(req: Request, res: Response): Promise<void> {
  const userId = parseId(req.params.userId);
  if (userId === null) { res.status(400).json({ success: false, message: 'Invalid user ID.' }); return; }

  const deal = await getOrCreateDailyDeal();
  if (!deal) { res.json({ success: true, data: { deleted: false } }); return; }

  const result = await prisma.dailyDealClaim.deleteMany({ where: { userId, dailyDealId: deal.id } });
  res.json({ success: true, data: { deleted: result.count > 0 } });
}

export async function adminResetJackpotMissions(req: Request, res: Response): Promise<void> {
  const userId = parseId(req.params.userId);
  if (userId === null) { res.status(400).json({ success: false, message: 'Invalid user ID.' }); return; }

  const today      = getCurrentDate();
  const todayStart = startOfDay(today);

  const claims        = await prisma.jackpotMissionClaim.findMany({ where: { userId, claimDate: today } });
  const missionCount  = claims.filter(c => c.missionType !== 'bonus').length;
  const bonusCount    = claims.filter(c => c.missionType === 'bonus').length;
  const ticketsToRemove = missionCount + bonusCount * 2;

  const [huntCount, tombolaSum, shopSum] = await Promise.all([
    prisma.metinHunt.count({ where: { userId, createdAt: { gte: todayStart } } }),
    prisma.tombolaSpin.aggregate({ where: { userId, createdAt: { gte: todayStart } }, _sum: { tier: true } }),
    prisma.purchase.aggregate({ where: { userId, createdAt: { gte: todayStart } }, _sum: { totalDR: true } }),
  ]);

  const offsets = [
    { mission: 'hunt',    value: huntCount },
    { mission: 'tombola', value: tombolaSum._sum.tier    ?? 0 },
    { mission: 'shop',    value: shopSum._sum.totalDR    ?? 0 },
  ];

  const jackpot = await prisma.jackpot.findFirst({
    where: { status: { in: ['active', 'pending'] } },
    orderBy: { createdAt: 'desc' },
  });

  await Promise.all([
    prisma.jackpotMissionClaim.deleteMany({ where: { userId, claimDate: today } }),
    jackpot && ticketsToRemove > 0
      ? prisma.jackpotEntry.updateMany({
          where: { jackpotId: jackpot.id, userId },
          data:  { tickets: { decrement: ticketsToRemove } },
        })
      : Promise.resolve(),
    ...offsets.map(({ mission, value }) =>
      prisma.jackpotMissionOffset.upsert({
        where:  { userId_offsetDate_missionType: { userId, offsetDate: today, missionType: mission } },
        update: { offsetValue: value },
        create: { userId, offsetDate: today, missionType: mission, offsetValue: value },
      })
    ),
  ]);

  res.json({ success: true, data: { deletedClaims: claims.length, ticketsRemoved: ticketsToRemove } });
}

export async function adminResetJackpotTickets(req: Request, res: Response): Promise<void> {
  const userId = parseId(req.params.userId);
  if (userId === null) { res.status(400).json({ success: false, message: 'Invalid user ID.' }); return; }

  const jackpot = await prisma.jackpot.findFirst({
    where:   { status: { in: ['active', 'pending'] } },
    orderBy: { createdAt: 'desc' },
  });
  if (!jackpot) { res.json({ success: true, data: { ticketsReset: 0 } }); return; }

  const entry = await prisma.jackpotEntry.findUnique({
    where: { jackpotId_userId: { jackpotId: jackpot.id, userId } },
  });
  const prev = entry?.tickets ?? 0;

  await prisma.jackpotEntry.updateMany({
    where: { jackpotId: jackpot.id, userId },
    data:  { tickets: 0 },
  });
  res.json({ success: true, data: { ticketsReset: prev } });
}

export async function adminDrawJackpot(_req: Request, res: Response): Promise<void> {
  const activeJackpot = await prisma.jackpot.findFirst({
    where:   { status: 'active' },
    orderBy: { createdAt: 'desc' },
  });

  if (!activeJackpot) {
    res.status(400).json({ success: false, message: 'No active jackpot found. Please start one first.' });
    return;
  }

  const result = await drawJackpotWinner(activeJackpot.id);
  if (!result) {
    res.status(400).json({ success: false, message: 'Cannot draw: no tickets or jackpot already drawn.' });
    return;
  }

  await grantJackpotBuff(result.winnerId, activeJackpot.id);
  res.json({ success: true, data: result });
}

export async function adminStartJackpot(_req: Request, res: Response): Promise<void> {
  const existing = await prisma.jackpot.findFirst({ where: { status: 'active' } });
  if (existing) {
    res.status(400).json({ success: false, message: 'A jackpot is already active.' });
    return;
  }

  const pending = await prisma.jackpot.findFirst({
    where:   { status: 'pending' },
    orderBy: { createdAt: 'desc' },
  });

  const jackpot = pending
    ? await prisma.jackpot.update({ where: { id: pending.id }, data: { status: 'active' } })
    : await prisma.jackpot.create({ data: { ...isoWeek(new Date()), pool: 0, status: 'active' } });

  res.json({ success: true, data: { id: jackpot.id, weekNumber: jackpot.weekNumber, year: jackpot.year, pool: jackpot.pool } });
}
