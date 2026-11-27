import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import Account from '../models/Account.js';
import ATM from '../models/ATM.js';
import Transaction from '../models/Transaction.js';
import AppError from './AppError.js';
import { calculateDispense, inventoryAfterDispense } from './cashDispenser.js';

export function assertAmount(amount, type) {
  const minimum = 1;
  if (!Number.isSafeInteger(amount) || amount < minimum || (type === 'withdrawal' && amount % 100 !== 0)) {
    throw new AppError(
      400,
      type === 'withdrawal'
        ? 'Enter a whole amount of at least ₹100 in multiples of ₹100.'
        : 'Enter a valid whole-number deposit amount greater than ₹0.',
      'INVALID_AMOUNT'
    );
  }
}

function transactionResponse(transaction, extra = {}) {
  return {
    transactionId: transaction.transactionId,
    type: transaction.type,
    amount: transaction.amount,
    status: transaction.status,
    updatedBalance: transaction.updatedBalance,
    createdAt: transaction.createdAt,
    failureReason: transaction.failureReason,
    ...extra
  };
}

async function findIdempotent(userId, key) {
  return Transaction.findOne({ userId, idempotencyKey: key });
}

async function transact({ userId, accountId, type, amount, idempotencyKey }) {
  assertAmount(amount, type);
  if (!idempotencyKey || idempotencyKey.length > 128) {
    throw new AppError(400, 'A valid Idempotency-Key header is required.', 'IDEMPOTENCY_KEY_REQUIRED');
  }

  const existing = await findIdempotent(userId, idempotencyKey);
  if (existing) {
    if (existing.type !== type || existing.amount !== amount) {
      throw new AppError(409, 'This idempotency key was already used for a different request.', 'IDEMPOTENCY_KEY_REUSED');
    }
    return transactionResponse(existing, { replayed: true });
  }

  const session = await mongoose.startSession();
  let response;
  let businessFailure;
  let transactionRecord;

  try {
    await session.withTransaction(async () => {
      const prior = await Transaction.findOne({ userId, idempotencyKey }).session(session);
      if (prior) {
        if (prior.type !== type || prior.amount !== amount) {
          throw new AppError(409, 'This idempotency key was already used for a different request.', 'IDEMPOTENCY_KEY_REUSED');
        }
        response = transactionResponse(prior, { replayed: true });
        return;
      }

      const account = await Account.findOne({ _id: accountId, userId, status: 'active' }).session(session);
      if (!account) throw new AppError(403, 'This account is not available for ATM transactions.', 'ACCOUNT_UNAVAILABLE');

      let updatedAccount;
      let notes;
      if (type === 'withdrawal') {
        if (account.balance < amount) {
          throw new AppError(400, 'There are insufficient funds in this account.', 'INSUFFICIENT_FUNDS');
        }

        const atmId = process.env.ATM_ID || 'DEMO-ATM-001';
        const atm = await ATM.findOne({ atmId }).session(session);
        if (!atm) throw new AppError(503, 'This ATM is not configured.', 'ATM_UNAVAILABLE');

        const inventory = Object.fromEntries(atm.cashInventory);
        notes = calculateDispense(amount, inventory);
        if (!notes) {
          throw new AppError(400, 'This ATM does not have the requested amount in available notes.', 'INSUFFICIENT_ATM_CASH');
        }

        updatedAccount = await Account.findOneAndUpdate(
          { _id: accountId, userId, status: 'active', balance: { $gte: amount } },
          { $inc: { balance: -amount } },
          { new: true, session }
        );
        if (!updatedAccount) {
          throw new AppError(400, 'There are insufficient funds in this account.', 'INSUFFICIENT_FUNDS');
        }

        const inventoryFilter = { _id: atm._id };
        const inventoryUpdate = {};
        for (const [denomination, count] of Object.entries(notes)) {
          if (!count) continue;
          inventoryFilter[`cashInventory.${denomination}`] = { $gte: count };
          inventoryUpdate[`cashInventory.${denomination}`] = -count;
        }
        const updatedAtm = await ATM.findOneAndUpdate(
          inventoryFilter,
          { $inc: inventoryUpdate },
          { new: true, session }
        );
        if (!updatedAtm) {
          throw new AppError(400, 'The available ATM notes changed. Please try again.', 'INSUFFICIENT_ATM_CASH');
        }
      } else {
        updatedAccount = await Account.findOneAndUpdate(
          { _id: accountId, userId, status: 'active' },
          { $inc: { balance: amount } },
          { new: true, session }
        );
        if (!updatedAccount) {
          throw new AppError(403, 'This account is not available for ATM transactions.', 'ACCOUNT_UNAVAILABLE');
        }
      }

      const [created] = await Transaction.create(
        [{
          transactionId: randomUUID(),
          userId,
          accountId,
          atmId: process.env.ATM_ID || 'DEMO-ATM-001',
          type,
          amount,
          status: 'success',
          updatedBalance: updatedAccount.balance,
          idempotencyKey
        }],
        { session }
      );
      transactionRecord = created;
      response = transactionResponse(created, notes ? { dispensedNotes: inventoryAfterDispense(notes) } : {});
    });
  } catch (error) {
    if (error instanceof AppError && error.status < 500 && error.code !== 'IDEMPOTENCY_KEY_REUSED') {
      businessFailure = error;
    } else if (error.code === 11000) {
      const prior = await findIdempotent(userId, idempotencyKey);
      if (prior && prior.type === type && prior.amount === amount) {
        return transactionResponse(prior, { replayed: true });
      }
      throw new AppError(409, 'This idempotency key has already been used.', 'IDEMPOTENCY_KEY_REUSED');
    } else {
      throw error;
    }
  } finally {
    await session.endSession();
  }

  if (businessFailure) {
    const account = await Account.findById(accountId).select('balance');
    let failed;
    try {
      failed = await Transaction.create({
        transactionId: randomUUID(),
        userId,
        accountId,
        atmId: process.env.ATM_ID || 'DEMO-ATM-001',
        type,
        amount,
        status: 'failed',
        updatedBalance: account?.balance,
        idempotencyKey,
        failureReason: businessFailure.message
      });
    } catch (error) {
      if (error.code !== 11000) throw error;
      const prior = await findIdempotent(userId, idempotencyKey);
      if (prior && prior.type === type && prior.amount === amount) {
        return transactionResponse(prior, { replayed: true });
      }
      throw new AppError(409, 'This idempotency key has already been used.', 'IDEMPOTENCY_KEY_REUSED');
    }
    throw Object.assign(businessFailure, { transaction: transactionResponse(failed) });
  }

  return response ?? transactionResponse(transactionRecord);
}

export const withdraw = (details) => transact({ ...details, type: 'withdrawal' });
export const deposit = (details) => transact({ ...details, type: 'deposit' });
