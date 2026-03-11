import { Request, Response } from 'express';
import prisma from '../lib/prisma';

export async function getLeaderboard(_req: Request, res: Response): Promise<void> {
  try {
    const users = await prisma.user.findMany({
      where:   { isAdmin: false },
      select: {
        id:          true,
        username:    true,
        yabbieCoins: true,
        _count:      { select: { purchases: true } },
      },
      orderBy: { yabbieCoins: 'desc' },
    });

    res.json({
      success: true,
      data: users.map((u, i) => ({
        rank:          i + 1,
        id:            u.id,
        username:      u.username,
        yabbieCoins:   u.yabbieCoins,
        purchaseCount: u._count.purchases,
      })),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    res.status(500).json({ success: false, message });
  }
}
