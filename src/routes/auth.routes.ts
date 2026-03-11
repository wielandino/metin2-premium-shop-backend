import { Router } from 'express';
import { login, register } from '../controllers/auth.controller';
import { validate } from '../middleware/validate';
import { loginBody, registerBody } from '../schemas/auth.schema';

const router = Router();

router.post('/login',    validate(loginBody),    login);
router.post('/register', validate(registerBody), register);

export default router;
