import { Router } from 'express';
import shopItemsRouter from './shopItems.routes';
import categoriesRouter from './categories.routes';
import purchaseRouter from './purchase.routes';
import userRouter from './user.routes';
import tombolaRouter from './tombola.routes';
import authRouter from './auth.routes';
import adminRouter from './admin.routes';
import metinHuntRouter from './metinHunt.routes';
import jackpotRouter from './jackpot.routes';
import { requireAuth } from '../middleware/auth.middleware';
import { getLeaderboard } from '../controllers/leaderboard.controller';

const router = Router();

router.use('/auth', authRouter);

router.use(requireAuth);

router.use('/admin', adminRouter);
router.use('/shop/items', shopItemsRouter);
router.use('/categories', categoriesRouter);
router.use('/purchase', purchaseRouter);
router.use('/user', userRouter);
router.use('/tombola', tombolaRouter);
router.use('/metin-hunt', metinHuntRouter);
router.use('/jackpot', jackpotRouter);
router.get('/leaderboard', getLeaderboard);

export default router;
