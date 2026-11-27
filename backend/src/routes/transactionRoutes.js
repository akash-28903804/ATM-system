import { Router } from 'express';
import {
  createDeposit,
  createWithdrawal,
  getHistory
} from '../controllers/transactionController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);
router.post('/withdraw', createWithdrawal);
router.post('/deposit', createDeposit);
router.get('/history', getHistory);
export default router;
