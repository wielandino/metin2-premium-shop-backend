import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export interface ApiError extends Error {
  statusCode?: number;
}

export const errorHandler = (
  err: ApiError | ZodError,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: 'Ungültige Eingabe.',
      errors: err.issues.map(issue => ({ field: issue.path.join('.'), message: issue.message })),
    });
    return;
  }

  const statusCode = (err as ApiError).statusCode ?? 500;
  const message = err.message || 'Interner Serverfehler';
  res.status(statusCode).json({ success: false, message });
};
