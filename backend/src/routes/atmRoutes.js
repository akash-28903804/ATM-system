import { Router } from 'express';
import { createAtmSession, endAtmSession } from '../controllers/atmController.js';
import { getCashInventory } from '../controllers/transactionController.js';
import { requireAppAuth, requireAuth } from '../middleware/auth.js';

const router = Router();
router.post('/verify-card', requireAppAuth, createAtmSession);
router.post('/authenticate', requireAppAuth, createAtmSession);
router.post('/end-session', requireAppAuth, endAtmSession);
router.get('/cash-inventory', requireAuth, getCashInventory);
export default router;
