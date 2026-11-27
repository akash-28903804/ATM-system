import Account from '../models/Account.js';
import AppError from '../services/AppError.js';

export async function getBalance(req, res, next) {
  try {
    const account = await Account.findOne({
      _id: req.auth.accountId,
      userId: req.auth.userId,
      status: 'active'
    }).select('accountNumber balance');
    if (!account) throw new AppError(403, 'This account is not available for ATM transactions.', 'ACCOUNT_UNAVAILABLE');
    res.json({
      accountNumber: account.accountNumber,
      availableBalance: account.balance,
      currency: 'INR',
      confirmedAt: new Date().toISOString()
    });
  } catch (error) {
    next(error);
  }
}
