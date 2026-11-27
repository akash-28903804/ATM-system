import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import Account from '../models/Account.js';
import AtmSession from '../models/AtmSession.js';
import Card from '../models/Card.js';
import MobileVerification from '../models/MobileVerification.js';
import User from '../models/User.js';
import AppError from '../services/AppError.js';

export async function requireAppAuth(req, _res, next) {
  try {
    const token = req.cookies?.atm_access;
    if (!token) {
      throw new AppError(401, 'Please sign in to continue.', 'UNAUTHORIZED');
    }

    let claims;
    try {
      claims = jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
      if (error.name === 'TokenExpiredError') {
        throw new AppError(401, 'Your application session has expired. Please sign in again.', 'TOKEN_EXPIRED');
      }
      throw new AppError(401, 'Your application session is invalid. Please sign in again.', 'INVALID_TOKEN');
    }

    const user = await User.findOne({ _id: claims.userId, status: 'active' }).select('username name email');
    if (!user) {
      throw new AppError(403, 'This application account is not active.', 'USER_UNAVAILABLE');
    }

    req.auth = { userId: String(user._id), user };
    next();
  } catch (error) {
    next(error);
  }
}

export async function requireAtmSession(req, _res, next) {
  try {
    const rawToken = req.cookies?.atm_session;
    if (!rawToken) {
      throw new AppError(403, 'Start an ATM session before using banking services.', 'ATM_SESSION_REQUIRED');
    }

    const sessionTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const session = await AtmSession.findOne({
      sessionTokenHash,
      userId: req.auth.userId,
      status: 'active'
    });
    if (!session) {
      throw new AppError(403, 'Your ATM session is no longer active. Start a new session.', 'ATM_SESSION_INVALID');
    }
    if (session.expiresAt <= new Date()) {
      await AtmSession.updateOne({ _id: session._id, status: 'active' }, { $set: { status: 'expired' } });
      throw new AppError(403, 'Your ATM session has expired. Start a new session.', 'ATM_SESSION_EXPIRED');
    }

    const [card, account, mobileVerification] = await Promise.all([
      Card.findOne({ _id: session.cardId, userId: req.auth.userId, accountId: session.accountId }),
      Account.findOne({ _id: session.accountId, userId: req.auth.userId }),
      MobileVerification.findOne({
        _id: session.mobileVerificationId,
        userId: req.auth.userId,
        cardId: session.cardId,
        status: 'verified',
        verifiedUntil: { $gt: new Date() }
      })
    ]);
    if (!mobileVerification) {
      await AtmSession.updateOne({ _id: session._id, status: 'active' }, { $set: { status: 'ended' } });
      throw new AppError(403, 'Your mobile verification has expired. Verify your number again.', 'MOBILE_VERIFICATION_EXPIRED');
    }
    if (!card || card.status !== 'active' || !card.expiryDate || card.expiryDate <= new Date()) {
      await AtmSession.updateOne({ _id: session._id, status: 'active' }, { $set: { status: 'ended' } });
      throw new AppError(403, 'The card for this ATM session is no longer available.', 'CARD_UNAVAILABLE');
    }
    if (!account || account.status !== 'active') {
      await AtmSession.updateOne({ _id: session._id, status: 'active' }, { $set: { status: 'ended' } });
      throw new AppError(403, 'The account for this ATM session is no longer available.', 'ACCOUNT_UNAVAILABLE');
    }

    req.atmSession = session;
    req.auth.accountId = String(account._id);
    req.auth.cardId = String(card._id);
    next();
  } catch (error) {
    next(error);
  }
}

export async function requireAuth(req, res, next) {
  return requireAppAuth(req, res, (error) => {
    if (error) return next(error);
    return requireAtmSession(req, res, next);
  });
}
