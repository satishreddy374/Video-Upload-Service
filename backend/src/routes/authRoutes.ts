import { Router } from 'express';
import { AuthController } from '../controllers/AuthController';
import { authenticate } from '../middlewares/authenticate';
import { authRateLimiter } from '../middlewares/rateLimiter';
import {
  registerValidator,
  loginValidator,
  refreshValidator,
} from '../validators/authValidators';
import { validate } from '../validators/validate';

const router = Router();

router.post('/register', authRateLimiter, registerValidator, validate, AuthController.register);
router.post('/login', authRateLimiter, loginValidator, validate, AuthController.login);
router.post('/refresh', refreshValidator, validate, AuthController.refresh);
router.post('/logout', AuthController.logout);
router.post('/logout-all', authenticate, AuthController.logoutAll);
router.get('/me', authenticate, AuthController.me);

export { router as authRoutes };
