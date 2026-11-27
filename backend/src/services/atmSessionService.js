import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import Account from '../models/Account.js';
import AtmSession from '../models/AtmSession.js';
import Card from '../models/Card.js';
import MobileVerification from '../models/MobileVerification.js';
import AppError from './AppError.js';
import { hashCardNumber } from './cardValidation.js';

export function hashSessionToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function authenticateCard({ userId, cardNumber, pin }) {
  const cardHash = hashCardNumber(cardNumber);
  let card = await Card.findOne({ cardNumber: cardHash }).select('+pinHash');
  if (!card) {
    card = await Card.findOne({ cardNumber, userId }).select('+pinHash +cardNumber');
  }
  if (!card || String(card.userId) !== String(userId)) {
    throw new AppError(401, 'Card number or PIN is incorrect.', 'INVALID_CARD_CREDENTIALS');
  }
  if (card.status !== 'active') {
    throw new AppError(card.status === 'blocked' ? 423 : 403, 'This card is not available.', 'CARD_UNAVAILABLE');
  }
  if (!card.expiryDate || card.expiryDate <= new Date()) {
    throw new AppError(403, 'This card has expired.', 'CARD_EXPIRED');
  }
  if (card.blockedUntil && card.blockedUntil > new Date()) {
    throw new AppError(423, 'Too many incorrect PIN attempts. Try again later.', 'CARD_TEMPORARILY_BLOCKED');
  }
  if (card.blockedUntil && card.blockedUntil <= new Date()) {
    await Card.updateOne(
      { _id: card._id, blockedUntil: { $lte: new Date() } },
      { $set: { failedAttempts: 0, blockedUntil: null } }
    );
    card.failedAttempts = 0;
  }

  if (!(await bcrypt.compare(String(pin), card.pinHash))) {
    const updatedCard = await Card.findByIdAndUpdate(
      card._id,
      { $inc: { failedAttempts: 1 } },
      { new: true }
    );
    const maxAttempts = Number.parseInt(process.env.PIN_MAX_ATTEMPTS || '3', 10);
    if (updatedCard.failedAttempts >= maxAttempts) {
      const blockMinutes = Number.parseInt(process.env.PIN_BLOCK_MINUTES || '15', 10);
      await Card.updateOne(
        { _id: card._id },
        { $set: { blockedUntil: new Date(Date.now() + blockMinutes * 60_000) } }
      );
      throw new AppError(423, `Too many incorrect PIN attempts. Card blocked for ${blockMinutes} minutes.`, 'CARD_TEMPORARILY_BLOCKED');
    }
    throw new AppError(401, 'Card number or PIN is incorrect.', 'INVALID_CARD_CREDENTIALS');
  }

  const account = await Account.findOne({
    _id: card.accountId,
    userId,
    status: 'active'
  });
  if (!account) {
    throw new AppError(403, 'This account is not available for ATM transactions.', 'ACCOUNT_UNAVAILABLE');
  }

  const mobileVerification = await MobileVerification.findOne({
    userId,
    cardId: card._id,
    status: 'verified',
    verifiedUntil: { $gt: new Date() }
  }).sort({ verifiedUntil: -1 });
  if (!mobileVerification) {
    throw new AppError(403, 'Verify the mobile number registered to your ATM card before starting an ATM session.', 'MOBILE_VERIFICATION_REQUIRED');
  }

  await Card.updateOne({ _id: card._id }, { $set: { failedAttempts: 0, blockedUntil: null } });
  await AtmSession.updateMany({ userId, status: 'active' }, { $set: { status: 'ended' } });

  const rawToken = crypto.randomBytes(32).toString('base64url');
  const minutes = Number.parseInt(process.env.ATM_SESSION_MINUTES || '10', 10);
  const expiresAt = new Date(Date.now() + minutes * 60_000);
  await AtmSession.create({
    sessionId: crypto.randomUUID(),
    sessionTokenHash: hashSessionToken(rawToken),
    userId,
    cardId: card._id,
    accountId: account._id,
    mobileVerificationId: mobileVerification._id,
    expiresAt,
    status: 'active'
  });

  return { token: rawToken, expiresAt, account: { accountNumber: account.accountNumber } };
}

export async function endUserAtmSession(userId, rawToken) {
  const query = { userId, status: 'active' };
  if (rawToken) query.sessionTokenHash = hashSessionToken(rawToken);
  await AtmSession.updateMany(query, { $set: { status: 'ended' } });
}

export async function endAtmSessionByToken(rawToken) {
  if (!rawToken) return;
  await AtmSession.updateOne(
    { sessionTokenHash: hashSessionToken(rawToken), status: 'active' },
    { $set: { status: 'ended' } }
  );
}
