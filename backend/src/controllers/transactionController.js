import Account from '../models/Account.js';
import ATM from '../models/ATM.js';
import Transaction from '../models/Transaction.js';
import { deposit, withdraw } from '../services/transactionService.js';

async function runTransaction(req, res, next, service) {
  try {
    const amount = req.body?.amount;
    const result = await service({
      userId: req.auth.userId,
      accountId: req.auth.accountId,
      amount,
      idempotencyKey: req.get('Idempotency-Key')
    });
    if (result.status === 'failed') {
      res.status(400).json({
        error: { code: 'TRANSACTION_FAILED', message: result.failureReason || 'The transaction failed.' },
        transaction: result
      });
      return;
    }
    res.json({ transaction: result });
  } catch (error) {
    if (error.transaction) {
      res.status(error.status).json({
        error: { code: error.code, message: error.message },
        transaction: error.transaction
      });
      return;
    }
    next(error);
  }
}

export function createWithdrawal(req, res, next) {
  return runTransaction(req, res, next, withdraw);
}

export function createDeposit(req, res, next) {
  return runTransaction(req, res, next, deposit);
}

export async function getHistory(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const [transactions, total] = await Promise.all([
      Transaction.find({ userId: req.auth.userId, accountId: req.auth.accountId })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select('transactionId type amount status updatedBalance createdAt failureReason'),
      Transaction.countDocuments({ userId: req.auth.userId, accountId: req.auth.accountId })
    ]);
    res.json({ transactions, page, limit, total });
  } catch (error) {
    next(error);
  }
}

export async function getCashInventory(_req, res, next) {
  try {
    const atm = await ATM.findOne({
      atmId: process.env.ATM_ID || 'DEMO-ATM-001'
    }).select('atmId location cashInventory');
    if (!atm) {
      const error = new Error('This ATM is not configured.');
      error.status = 503;
      error.code = 'ATM_UNAVAILABLE';
      throw error;
    }
    const cashInventory = Object.fromEntries(atm.cashInventory);
    const availableCash = Object.entries(cashInventory)
      .reduce((sum, [denomination, count]) => sum + Number(denomination) * count, 0);
    res.json({ atmId: atm.atmId, location: atm.location, cashInventory, availableCash, currency: 'INR' });
  } catch (error) {
    next(error);
  }
}
