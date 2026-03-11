import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET ?? 'metin2-shop-secret-change-in-production';

interface JwtPayload {
  userId: number;
  username: string;
  isAdmin: boolean;
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ success: false, message: 'Nicht angemeldet.' });
    return;
  }

  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET) as JwtPayload;
    req.user = { userId: payload.userId, username: payload.username, isAdmin: payload.isAdmin ?? false };
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Sitzung abgelaufen. Bitte neu anmelden.' });
  }
}
