import { Router } from 'express';
import {
  getDailyDeal, updateUserBalance, getUsers, updateUserById,
  getYabbieStats, getYabbieTransactions, bulkUpdateUsers, setStreakDay,
  resetAllStreaks, getAdminYabbieBonus, setAdminYabbieBonus,
  getAdminItems, createItem, updateItem, deleteItem,
  getAdminCategories, createCategory, updateCategory, deleteCategory,
  getAccessCodes, createAccessCode,
  getAdminJackpotUser, adminResetJackpotMissions, adminResetJackpotTickets,
  adminDrawJackpot, adminStartJackpot, getAdminActiveBuffs,
  adminRemoveJackpotBuff, adminResetDailyDealClaim,
} from '../controllers/admin.controller';
import { validate } from '../middleware/validate';
import {
  updateUserBalanceBody, updateUserByIdBody, bulkUpdateBody, setStreakDayBody,
  setYabbieBonusBody, createItemBody, updateItemBody,
  createCategoryBody, updateCategoryBody, createAccessCodeBody,
  categoryIdQuery,
} from '../schemas/admin.schema';
import { userIdParam, itemIdParam, categoryIdParam } from '../schemas/shared.schema';

const router = Router();

router.get('/daily-deal',          getDailyDeal);
router.patch('/user',              validate(updateUserBalanceBody), updateUserBalance);
router.get('/users',               getUsers);
router.patch('/users/:userId',     validate(userIdParam, 'params'), validate(updateUserByIdBody), updateUserById);
router.get('/yabbie-stats',        getYabbieStats);
router.get('/yabbie-transactions', getYabbieTransactions);
router.post('/bulk-update',        validate(bulkUpdateBody),        bulkUpdateUsers);
router.post('/streak/set',         validate(setStreakDayBody),       setStreakDay);
router.post('/streak/reset-all',   resetAllStreaks);
router.get('/yabbie-bonus',        getAdminYabbieBonus);
router.post('/yabbie-bonus',       validate(setYabbieBonusBody),    setAdminYabbieBonus);

router.get('/items',              validate(categoryIdQuery, 'query'), getAdminItems);
router.post('/items',             validate(createItemBody),           createItem);
router.put('/items/:itemId',      validate(itemIdParam, 'params'),    validate(updateItemBody),    updateItem);
router.delete('/items/:itemId',   validate(itemIdParam, 'params'),    deleteItem);

router.get('/categories',                validate(categoryIdQuery, 'query'), getAdminCategories);
router.post('/categories',               validate(createCategoryBody),        createCategory);
router.put('/categories/:categoryId',    validate(categoryIdParam, 'params'), validate(updateCategoryBody), updateCategory);
router.delete('/categories/:categoryId', validate(categoryIdParam, 'params'), deleteCategory);

router.get('/access-codes',  getAccessCodes);
router.post('/access-codes', validate(createAccessCodeBody), createAccessCode);

router.get('/jackpot/active-buffs',                    getAdminActiveBuffs);
router.get('/jackpot/user/:userId',                    validate(userIdParam, 'params'), getAdminJackpotUser);
router.post('/jackpot/user/:userId/reset-missions',    validate(userIdParam, 'params'), adminResetJackpotMissions);
router.post('/jackpot/user/:userId/reset-tickets',     validate(userIdParam, 'params'), adminResetJackpotTickets);
router.delete('/jackpot/user/:userId/buff',            validate(userIdParam, 'params'), adminRemoveJackpotBuff);
router.post('/daily-deal/user/:userId/reset-claim',    validate(userIdParam, 'params'), adminResetDailyDealClaim);
router.post('/jackpot/draw',  adminDrawJackpot);
router.post('/jackpot/start', adminStartJackpot);

export default router;
