import { Router } from 'express';
import { getShopItems, getShopItemById } from '../controllers/shopItems.controller';

const router = Router();

router.get('/', getShopItems);
router.get('/:id', getShopItemById);

export default router;
