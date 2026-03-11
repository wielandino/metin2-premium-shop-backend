import { Router } from 'express';
import { getTombolaItems, spin } from '../controllers/tombola.controller';
import { validate } from '../middleware/validate';
import { tierParam, spinBody } from '../schemas/tombola.schema';

const router = Router();

router.get('/items/:tier', validate(tierParam, 'params'), getTombolaItems);
router.post('/spin',       validate(spinBody),             spin);

export default router;
