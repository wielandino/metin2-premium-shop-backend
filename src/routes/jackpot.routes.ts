import { Router, Request, Response } from 'express';
import { getCurrentJackpot, getPlayerTickets, getTotalTickets } from '../services/jackpot.service';
import { getMissionStatus } from '../services/jackpotMission.service';
import prisma from '../lib/prisma';
import { getCurrentDate, isoWeek } from '../utils/date';
import { validate } from '../middleware/validate';
import { ackBody } from '../schemas/jackpot.schema';

const router = Router();

const winnerName = (winner: { username: string } | null | undefined) =>
  winner?.username ?? 'Unknown';

router.get('/current', async (req: Request, res: Response) => {
  const userId = req.user!.userId;
  const today  = getCurrentDate();

  const [activeJackpot, missions] = await Promise.all([
    getCurrentJackpot(),
    getMissionStatus(userId, today),
  ]);

  if (activeJackpot) {
    const [playerTickets, totalTickets, buff] = await Promise.all([
      getPlayerTickets(userId),
      getTotalTickets(),
      prisma.jackpotBuff.findFirst({ where: { userId, validDate: today } }),
    ]);

    res.json({
      success: true,
      data: {
        activeJackpot: true,
        pool:          activeJackpot.pool,
        weekNumber:    activeJackpot.weekNumber,
        year:          activeJackpot.year,
        playerTickets,
        totalTickets,
        missions,
        hasActiveBuff: buff !== null,
        drawnJackpot:  null,
      },
    });
    return;
  }

  const [drawnJackpot, pendingJackpot] = await Promise.all([
    prisma.jackpot.findFirst({
      where:   { status: 'drawn' },
      orderBy: { drawnAt: 'desc' },
      include: { winner: { select: { username: true } } },
    }),
    prisma.jackpot.findFirst({
      where:   { status: 'pending' },
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  let playerTickets = 0;
  let totalTickets  = 0;
  if (pendingJackpot) {
    const [pEntry, pTotal] = await Promise.all([
      prisma.jackpotEntry.findUnique({
        where: { jackpotId_userId: { jackpotId: pendingJackpot.id, userId } },
      }),
      prisma.jackpotEntry.aggregate({
        where: { jackpotId: pendingJackpot.id },
        _sum:  { tickets: true },
      }),
    ]);
    playerTickets = pEntry?.tickets ?? 0;
    totalTickets  = pTotal._sum.tickets ?? 0;
  }

  const buff = await prisma.jackpotBuff.findFirst({ where: { userId, validDate: today } });
  const { weekNumber: currentWeek, year: currentYear } = isoWeek(new Date());

  res.json({
    success: true,
    data: {
      activeJackpot: false,
      pool:          pendingJackpot?.pool ?? 0,
      weekNumber:    pendingJackpot?.weekNumber ?? currentWeek,
      year:          pendingJackpot?.year ?? currentYear,
      playerTickets,
      totalTickets,
      missions,
      hasActiveBuff: buff !== null,
      drawnJackpot: drawnJackpot ? {
        pool:       drawnJackpot.pool,
        weekNumber: drawnJackpot.weekNumber,
        year:       drawnJackpot.year,
        winnerName: winnerName(drawnJackpot.winner),
      } : null,
    },
  });
});

router.get('/result', async (req: Request, res: Response) => {
  const userId = req.user!.userId;

  const jackpot = await prisma.jackpot.findFirst({
    where:   { drawnAt: { not: null } },
    orderBy: { drawnAt: 'desc' },
    include: {
      winner:     { select: { id: true, username: true } },
      entries:    { where: { userId }, select: { tickets: true } },
      resultAcks: { where: { userId }, select: { id: true } },
    },
  });

  const userTickets = jackpot?.entries[0]?.tickets ?? 0;

  if (!jackpot || jackpot.resultAcks.length > 0 || userTickets === 0) {
    res.json({ success: true, data: { pending: false } });
    return;
  }

  const totalTickets = await prisma.jackpotEntry.aggregate({
    where: { jackpotId: jackpot.id },
    _sum:  { tickets: true },
  });

  res.json({
    success: true,
    data: {
      pending:      true,
      jackpotId:    jackpot.id,
      weekNumber:   jackpot.weekNumber,
      year:         jackpot.year,
      pool:         jackpot.pool,
      winnerId:     jackpot.winnerId,
      winnerName:   winnerName(jackpot.winner),
      userWon:      jackpot.winnerId === userId,
      userTickets,
      totalTickets: totalTickets._sum.tickets ?? 0,
    },
  });
});

router.post('/result/ack', validate(ackBody), async (req: Request, res: Response) => {
  const userId = req.user!.userId;
  const { jackpotId } = req.body as { jackpotId: number };

  await prisma.jackpotResultAck.upsert({
    where:  { userId_jackpotId: { userId, jackpotId } },
    update: {},
    create: { userId, jackpotId },
  });

  res.json({ success: true, data: {} });
});

export default router;
