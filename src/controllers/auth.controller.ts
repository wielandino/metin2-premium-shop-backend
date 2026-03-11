import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma';

const JWT_SECRET     = process.env.JWT_SECRET ?? 'metin2-shop-secret-change-in-production';
const JWT_EXPIRES_IN = '24h';

function createToken(userId: number, username: string, isAdmin: boolean): string {
  return jwt.sign({ userId, username, isAdmin }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

export async function login(req: Request, res: Response): Promise<void> {
  const { code } = req.body as { code: string };

  const accessCode = await prisma.accessCode.findUnique({
    where:   { code: code.trim().toUpperCase() },
    include: { user: true },
  });

  if (!accessCode) {
    res.status(404).json({ success: false, message: 'Invalid code.' });
    return;
  }

  if (accessCode.user) {
    const token = createToken(accessCode.user.id, accessCode.user.username, accessCode.user.isAdmin);
    res.json({
      success: true,
      data: {
        token,
        user: { id: accessCode.user.id, username: accessCode.user.username, isAdmin: accessCode.user.isAdmin },
      },
    });
    return;
  }

  res.json({ success: true, data: { requiresRegistration: true } });
}

export async function register(req: Request, res: Response): Promise<void> {
  const { code, name } = req.body as { code: string; name: string };

  const trimmedCode = code.trim().toUpperCase();
  const trimmedName = name.trim();

  const accessCode = await prisma.accessCode.findUnique({ where: { code: trimmedCode } });

  if (!accessCode) {
    res.status(404).json({ success: false, message: 'Invalid code.' });
    return;
  }

  if (accessCode.userId !== null) {
    res.status(409).json({ success: false, message: 'Code already redeemed.' });
    return;
  }

  const existingUser = await prisma.user.findUnique({ where: { username: trimmedName } });
  if (existingUser) {
    res.status(409).json({ success: false, message: 'Name already taken.' });
    return;
  }

  const user = await prisma.user.create({
    data: {
      username:       trimmedName,
      isAdmin:        accessCode.isAdmin,
      drBalance:      500,
      tombolaTickets: 3,
      yabbieCoins:    0,
      accessCode:     { connect: { code: trimmedCode } },
    },
  });

  const token = createToken(user.id, user.username, user.isAdmin);
  res.json({
    success: true,
    data: {
      token,
      user: { id: user.id, username: user.username, isAdmin: user.isAdmin },
    },
  });
}
