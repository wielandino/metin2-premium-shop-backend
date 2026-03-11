import { Router } from 'express';
import { getArmorStatus, claimDailyItems, addBonus, switchBonus, convertAddersToSwitcher } from '../controllers/armor.controller';
import {
  hunt, getLootTables, buyExtraHunt,
  adminResetHunts, adminRefillArmor, adminGiveArmorAll, adminGiveArmorUser,
  adminResetHuntsUser, adminResetHuntsAll,
} from '../controllers/metinHunt.controller';
import { validate } from '../middleware/validate';
import { huntBody, armorSlotBody, giveArmorBody } from '../schemas/metinHunt.schema';

const router = Router();

router.get('/status',                         getArmorStatus);
router.get('/loot-tables',                    getLootTables);
router.post('/claim-daily',                   claimDailyItems);
router.post('/armor/add',                     validate(armorSlotBody), addBonus);
router.post('/armor/switch',                  validate(armorSlotBody), switchBonus);
router.post('/armor/convert-adders',          convertAddersToSwitcher);
router.post('/hunt',                          validate(huntBody), hunt);
router.post('/buy-extra-hunt',                buyExtraHunt);
router.post('/admin/reset-hunts',             adminResetHunts);
router.post('/admin/refill-armor',            adminRefillArmor);
router.post('/admin/give-armor-all',          validate(giveArmorBody), adminGiveArmorAll);
router.post('/admin/give-armor-user/:userId', validate(giveArmorBody), adminGiveArmorUser);
router.post('/admin/reset-hunts-user/:userId', adminResetHuntsUser);
router.post('/admin/reset-hunts-all',         adminResetHuntsAll);

export default router;
