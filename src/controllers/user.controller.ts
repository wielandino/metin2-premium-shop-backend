import { Request, Response } from 'express';
import prisma from '../lib/prisma';
import { getUserDailyDealStatus } from '../services/dailyDeal.service';
import { getStreakStatus, claimLoginStreak as claimStreak, getAdminYabbieBonusPercent } from '../services/loginStreak.service';
import { parseId } from '../utils/params';

const getUser = async (userId: string) => {
  const id = parseId(userId);
  if (id === null) return null;
  return prisma.user.findUnique({ where: { id } });
};

export const getTombolaTickets = async (req: Request, res: Response): Promise<void> => {
  const user = await getUser(req.params.userId);
  if (!user) { res.status(404).json({ success: false, message: 'User not found.' }); return; }
  res.json({ success: true, data: { tombolaTickets: user.tombolaTickets } });
};

export const getYabbieCoins = async (req: Request, res: Response): Promise<void> => {
  const user = await getUser(req.params.userId);
  if (!user) { res.status(404).json({ success: false, message: 'User not found.' }); return; }
  res.json({ success: true, data: { yabbieCoins: user.yabbieCoins } });
};

export const getDrBalance = async (req: Request, res: Response): Promise<void> => {
  const user = await getUser(req.params.userId);
  if (!user) { res.status(404).json({ success: false, message: 'User not found.' }); return; }
  res.json({ success: true, data: { drBalance: user.drBalance } });
};

export const addTombolaTickets = async (req: Request, res: Response): Promise<void> => {
  const { amount } = req.body as { amount: number };
  const user = await getUser(req.params.userId);
  if (!user) { res.status(404).json({ success: false, message: 'User not found.' }); return; }
  const updated = await prisma.user.update({
    where: { id: user.id },
    data:  { tombolaTickets: { increment: amount } },
  });
  res.json({ success: true, data: { tombolaTickets: updated.tombolaTickets } });
};

export const addYabbieCoins = async (req: Request, res: Response): Promise<void> => {
  const { amount } = req.body as { amount: number };
  const user = await getUser(req.params.userId);
  if (!user) { res.status(404).json({ success: false, message: 'User not found.' }); return; }
  const updated = await prisma.user.update({
    where: { id: user.id },
    data:  { yabbieCoins: { increment: amount } },
  });
  res.json({ success: true, data: { yabbieCoins: updated.yabbieCoins } });
};

export const getDailyDealStatus = async (req: Request, res: Response): Promise<void> => {
  const userId = req.user?.userId;
  if (!userId) { res.status(401).json({ success: false, message: 'Not authenticated.' }); return; }
  const status = await getUserDailyDealStatus(userId);
  res.json({ success: true, data: status });
};

export const getLoginStreak = async (req: Request, res: Response): Promise<void> => {
  const userId = req.user?.userId;
  if (!userId) { res.status(401).json({ success: false, message: 'Not authenticated.' }); return; }
  const [status, adminBonusPercent] = await Promise.all([
    getStreakStatus(userId),
    getAdminYabbieBonusPercent(),
  ]);
  res.json({ success: true, data: { ...status, adminBonusPercent } });
};

export const claimLoginStreak = async (req: Request, res: Response): Promise<void> => {
  const userId = req.user?.userId;
  if (!userId) { res.status(401).json({ success: false, message: 'Not authenticated.' }); return; }
  try {
    const result = await claimStreak(userId);
    res.json({ success: true, data: result });
  } catch (err) {
    console.error('claimLoginStreak error:', err);
    res.status(500).json({ success: false, message: err instanceof Error ? err.message : 'Claim failed.' });
  }
};
