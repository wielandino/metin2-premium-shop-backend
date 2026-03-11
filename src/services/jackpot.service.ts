import prisma from '../lib/prisma';
import { getCurrentDate, isoWeek } from '../utils/date';

export const getCurrentJackpot = async () => {
  return prisma.jackpot.findFirst({
    where: { status: 'active' },
    orderBy: { createdAt: 'desc' },
  });
};

const getTargetJackpot = async () => {
  const active = await getCurrentJackpot();
  if (active) return active;

  const pending = await prisma.jackpot.findFirst({
    where: { status: 'pending' },
    orderBy: { createdAt: 'desc' },
  });
  if (pending) return pending;

  const { weekNumber, year } = isoWeek(new Date());
  return prisma.jackpot.create({ data: { weekNumber, year, pool: 0, status: 'pending' } });
};

export const addToJackpot = async (amount: number): Promise<number> => {
  const jackpot = await getTargetJackpot();
  const updated = await prisma.jackpot.update({
    where: { id: jackpot.id },
    data: { pool: { increment: amount } },
  });
  return updated.pool;
};

export const addJackpotTickets = async (userId: number, amount: number): Promise<number> => {
  const jackpot = await getTargetJackpot();
  const entry = await prisma.jackpotEntry.upsert({
    where: { jackpotId_userId: { jackpotId: jackpot.id, userId } },
    update: { tickets: { increment: amount } },
    create: { jackpotId: jackpot.id, userId, tickets: amount },
  });
  return entry.tickets;
};

export const getPlayerTickets = async (userId: number): Promise<number> => {
  const jackpot = await getTargetJackpot();
  const entry = await prisma.jackpotEntry.findUnique({
    where: { jackpotId_userId: { jackpotId: jackpot.id, userId } },
  });
  return entry?.tickets ?? 0;
};

export const getTotalTickets = async (): Promise<number> => {
  const jackpot = await getTargetJackpot();
  const result = await prisma.jackpotEntry.aggregate({
    where: { jackpotId: jackpot.id },
    _sum: { tickets: true },
  });
  return result._sum.tickets ?? 0;
};

export const grantJackpotBuff = async (userId: number, jackpotId: number): Promise<void> => {
  await prisma.jackpotBuff.create({
    data: { userId, jackpotId, validDate: getCurrentDate() },
  });
};

export const hasActiveJackpotBuff = async (userId: number, date: string): Promise<boolean> => {
  const buff = await prisma.jackpotBuff.findFirst({ where: { userId, validDate: date } });
  return buff !== null;
};

export const drawJackpotWinner = async (jackpotId: number): Promise<{
  winnerId: number;
  winnerName: string;
  pool: number;
  tickets: number;
  totalTickets: number;
} | null> => {
  const jackpot = await prisma.jackpot.findUnique({
    where: { id: jackpotId },
    include: {
      entries: {
        include: { user: { select: { id: true, username: true } } },
        where: { tickets: { gt: 0 } },
      },
    },
  });

  if (!jackpot || jackpot.entries.length === 0 || jackpot.drawnAt || jackpot.status !== 'active') return null;

  const totalTickets = jackpot.entries.reduce((sum, e) => sum + e.tickets, 0);
  const roll = Math.floor(Math.random() * totalTickets);

  let accumulated = 0;
  const winner = jackpot.entries.find(e => (accumulated += e.tickets) > roll)
    ?? jackpot.entries[jackpot.entries.length - 1];

  await prisma.jackpot.update({
    where: { id: jackpot.id },
    data: { winnerId: winner.userId, drawnAt: new Date(), status: 'drawn' },
  });

  return {
    winnerId:     winner.userId,
    winnerName:   winner.user.username,
    pool:         jackpot.pool,
    tickets:      winner.tickets,
    totalTickets,
  };
};
