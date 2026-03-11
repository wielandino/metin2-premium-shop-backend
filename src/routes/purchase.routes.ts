import { Router } from 'express';
import { processPurchase } from '../controllers/purchase.controller';
import { validate } from '../middleware/validate';
import { purchaseBody } from '../schemas/purchase.schema';

const router = Router();

router.post('/', validate(purchaseBody), processPurchase);

export default router;
