import { Router } from 'express';
import {
  getTombolaTickets, getYabbieCoins, getDrBalance,
  addTombolaTickets, addYabbieCoins,
  getDailyDealStatus, getLoginStreak, claimLoginStreak,
} from '../controllers/user.controller';
import { validate } from '../middleware/validate';
import { addAmountBody } from '../schemas/user.schema';

const router = Router();

router.get('/daily-deal-status',  getDailyDealStatus);
router.get('/login-streak',       getLoginStreak);
router.post('/login-streak/claim', claimLoginStreak);

router.get('/:userId/tombola-tickets',  getTombolaTickets);
router.get('/:userId/yabbie-coins',     getYabbieCoins);
router.get('/:userId/dr-balance',       getDrBalance);
router.post('/:userId/tombola-tickets', validate(addAmountBody), addTombolaTickets);
router.post('/:userId/yabbie-coins',    validate(addAmountBody), addYabbieCoins);

export default router;
