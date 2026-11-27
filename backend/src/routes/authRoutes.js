import { Router } from 'express';
import { createAccount, createSession, destroySession, getCurrentUser } from '../controllers/authController.js';
import { requireAppAuth } from '../middleware/auth.js';

const router = Router();
router.post('/register', createAccount);
router.post('/login', createSession);
router.get('/me', requireAppAuth, getCurrentUser);
router.post('/logout', requireAppAuth, destroySession);
export default router;
