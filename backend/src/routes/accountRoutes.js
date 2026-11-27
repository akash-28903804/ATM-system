import { Router } from 'express';
import { getBalance } from '../controllers/accountController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.get('/balance', requireAuth, getBalance);
export default router;
