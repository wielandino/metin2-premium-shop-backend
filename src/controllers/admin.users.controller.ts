import { Request, Response } from 'express';
import prisma from '../lib/prisma';
import { STREAK_DR_THRESHOLD, STREAK_YABBIE_BONUS_PERCENT } from '../config/streakConfig';
import { getCurrentDate } from '../utils/date';
import { parseId } from '../utils/params';

export async function getUsers(_req: Request, res: Response): Promise<void> {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'asc' },
    include: { _count: { select: { purchases: true } } },
  });

  res.json({
    success: true,
    data: users.map(u => ({
      id:            u.id,
      username:      u.username,
      isAdmin:       u.isAdmin,
      drBalance:     u.drBalance,
      tombolaTickets: u.tombolaTickets,
      yabbieCoins:   u.yabbieCoins,
      createdAt:     u.createdAt,
      purchaseCount: u._count.purchases,
    })),
  });
}

export async function updateUserById(req: Request, res: Response): Promise<void> {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }

  const targetId = parseId(req.params.userId);
  if (targetId === null) { res.status(400).json({ success: false, message: 'Invalid user ID.' }); return; }

  const { drBalance, tombolaTickets, yabbieCoins } = req.body as {
    drBalance?: number; tombolaTickets?: number; yabbieCoins?: number;
  };

  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) { res.status(404).json({ success: false, message: 'User not found.' }); return; }

  const updated = await prisma.user.update({
    where: { id: targetId },
    data: {
      ...(drBalance      !== undefined ? { drBalance }      : {}),
      ...(tombolaTickets !== undefined ? { tombolaTickets } : {}),
      ...(yabbieCoins    !== undefined ? { yabbieCoins }    : {}),
    },
  });

  res.json({
    success: true,
    data: { id: updated.id, drBalance: updated.drBalance, tombolaTickets: updated.tombolaTickets, yabbieCoins: updated.yabbieCoins },
  });
}

export async function updateUserBalance(req: Request, res: Response): Promise<void> {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }

  const { drBalance, tombolaTickets } = req.body as { drBalance?: number; tombolaTickets?: number };

  const updated = await prisma.user.update({
    where: { id: req.user.userId },
    data: {
      ...(drBalance      !== undefined ? { drBalance }      : {}),
      ...(tombolaTickets !== undefined ? { tombolaTickets } : {}),
    },
  });

  res.json({ success: true, data: { drBalance: updated.drBalance, tombolaTickets: updated.tombolaTickets } });
}

export async function bulkUpdateUsers(req: Request, res: Response): Promise<void> {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }

  const { field, operation, amount } = req.body as {
    field: 'yabbieCoins' | 'drBalance' | 'tombolaTickets';
    operation: 'add' | 'remove';
    amount: number;
  };

  try {
    if (operation === 'remove') {
      const users = await prisma.user.findMany({
        select: { id: true, drBalance: true, tombolaTickets: true, yabbieCoins: true },
      });
      await prisma.$transaction(
        users.map(u => {
          const current = u[field as 'drBalance' | 'tombolaTickets' | 'yabbieCoins'];
          return prisma.user.update({
            where: { id: u.id },
            data:  { [field]: Math.max(0, current - amount) },
          });
        }),
      );
    } else {
      await prisma.user.updateMany({ data: { [field]: { increment: amount } } });
    }

    const updatedCount = await prisma.user.count();
    res.json({ success: true, data: { affectedUsers: updatedCount, field, operation, amount } });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ success: false, message });
  }
}

export async function resetAllStreaks(req: Request, res: Response): Promise<void> {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }

  const result = await prisma.loginStreak.updateMany({
    data: { currentStreak: 0, longestStreak: 0, lastClaimedDate: null },
  });
  res.json({ success: true, data: { affectedUsers: result.count } });
}

export async function setStreakDay(req: Request, res: Response): Promise<void> {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }

  const { streakDay } = req.body as { streakDay: number };
  const userId        = req.user.userId;
  const preparedStreak = streakDay - 1;

  const existing   = await prisma.loginStreak.findUnique({ where: { userId } });
  const newLongest = Math.max(preparedStreak, existing?.longestStreak ?? 0);

  await prisma.loginStreak.upsert({
    where:  { userId },
    update: { currentStreak: preparedStreak, longestStreak: newLongest, lastClaimedDate: getCurrentDate(-1) },
    create: { userId, currentStreak: preparedStreak, longestStreak: newLongest, lastClaimedDate: getCurrentDate(-1) },
  });

  const bonusPercent = streakDay >= STREAK_DR_THRESHOLD
    ? STREAK_YABBIE_BONUS_PERCENT * (streakDay - STREAK_DR_THRESHOLD + 1)
    : 0;

  res.json({ success: true, data: { currentStreak: streakDay, bonusPercent } });
}

export async function getAdminYabbieBonus(req: Request, res: Response): Promise<void> {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }

  const setting = await prisma.globalSetting.findUnique({ where: { key: 'yabbieBonusPercent' } });
  const percent = setting ? parseFloat(setting.value) || 0 : 0;
  res.json({ success: true, data: { percent } });
}

export async function setAdminYabbieBonus(req: Request, res: Response): Promise<void> {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }

  const { percent } = req.body as { percent: number };
  await prisma.globalSetting.upsert({
    where:  { key: 'yabbieBonusPercent' },
    update: { value: String(percent) },
    create: { key: 'yabbieBonusPercent', value: String(percent) },
  });
  res.json({ success: true, data: { percent } });
}

export async function getYabbieStats(req: Request, res: Response): Promise<void> {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }

  try {
    const [users, dailyDeals, totalEverEarned] = await Promise.all([
      prisma.user.findMany({
        select: { id: true, username: true, yabbieCoins: true, _count: { select: { purchases: true } } },
        orderBy: { yabbieCoins: 'desc' },
      }),
      prisma.dailyDeal.findMany({
        include: { shopItem: { select: { name: true } }, claims: { select: { id: true } } },
        orderBy: { date: 'desc' },
      }),
      prisma.purchaseReward.aggregate({ where: { type: 'yabbie_coins' }, _sum: { amount: true } }),
    ]);

    const totalInCirculation = users.reduce((s, u) => s + u.yabbieCoins, 0);

    res.json({
      success: true,
      data: {
        stats: {
          totalInCirculation,
          totalEverEarned:  totalEverEarned._sum.amount ?? 0,
          averagePerUser:   users.length > 0 ? Math.round(totalInCirculation / users.length) : 0,
          usersWithCoins:   users.filter(u => u.yabbieCoins > 0).length,
          userCount:        users.length,
        },
        leaderboard: users.map(u => ({
          id: u.id, username: u.username, yabbieCoins: u.yabbieCoins, purchaseCount: u._count.purchases,
        })),
        dailyDeals: dailyDeals.map(d => ({
          date:             d.date,
          itemName:         d.shopItem.name,
          bonusYabbieCoins: d.bonusYabbieCoins,
          claimCount:       d.claims.length,
          totalDistributed: d.claims.length * d.bonusYabbieCoins,
        })),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ success: false, message });
  }
}

export async function getYabbieTransactions(req: Request, res: Response): Promise<void> {
  if (!req.user?.isAdmin) { res.status(403).json({ success: false, message: 'Forbidden.' }); return; }

  const page  = Math.max(1, parseInt(req.query.page as string) || 1);
  const limit = 15;
  const skip  = (page - 1) * limit;

  try {
    const [rewards, total] = await Promise.all([
      prisma.purchaseReward.findMany({
        where:   { type: 'yabbie_coins' },
        include: { purchase: { include: { user: { select: { id: true, username: true } } } } },
        orderBy: { id: 'desc' },
        skip,
        take: limit,
      }),
      prisma.purchaseReward.count({ where: { type: 'yabbie_coins' } }),
    ]);

    res.json({
      success: true,
      data: {
        transactions: rewards.map(r => ({
          id:          r.id,
          userId:      r.purchase.user.id,
          username:    r.purchase.user.username,
          amount:      r.amount ?? 0,
          description: r.description,
          createdAt:   r.purchase.createdAt,
        })),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ success: false, message });
  }
}
