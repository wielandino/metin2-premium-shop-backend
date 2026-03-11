import 'express';

declare module 'express' {
  interface Request {
    user?: {
      userId: number;
      username: string;
      isAdmin: boolean;
    };
  }
}
