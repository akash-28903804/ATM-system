import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import Account from '../models/Account.js';
import Card from '../models/Card.js';
import MobileVerification from '../models/MobileVerification.js';
import User from '../models/User.js';
import AppError from './AppError.js';
import {
  hashCardNumber,
  isValidAtmPin,
  isValidIndianMobileNumber,
  maskCardNumber,
  maskMobileNumber,
  validateCardInput
} from './cardValidation.js';

const OTP_LIFETIME_MS = 5 * 60_000;
const OTP_COOLDOWN_MS = 60_000;
const VERIFIED_LIFETIME_MS = 15 * 60_000;
const MAX_OTP_ATTEMPTS = 5;

export async function migrateLegacyCardNumbers() {
  const legacyCards = await Card.find({ cardNumber: /^\d{16}$/ }).select('+cardNumber');
  let migrated = 0;
  for (const card of legacyCards) {
    const user = await User.findById(card.userId).select('name');
    const result = await Card.updateOne(
      { _id: card._id, cardNumber: card.cardNumber },
      {
        $set: {
          cardNumber: hashCardNumber(card.cardNumber),
          last4: card.cardNumber.slice(-4),
          cardholderName: card.cardholderName || user?.name || 'Cardholder'
        }
      }
    );
    migrated += result.modifiedCount;
  }
  return migrated;
}

function hashOtp(otp) {
  return crypto.createHmac('sha256', process.env.JWT_SECRET).update(otp).digest('hex');
}

function cardResponse(card) {
  const status = card.expiryDate <= new Date() ? 'expired' : card.status;
  return {
    id: String(card._id),
    cardholderName: card.cardholderName,
    cardNumber: maskCardNumber(card.last4),
    mobileNumber: maskMobileNumber(card.mobileNumber),
    expiryDate: `${String(card.expiryDate.getUTCMonth() + 1).padStart(2, '0')}/${String(card.expiryDate.getUTCFullYear()).slice(-2)}`,
    status
  };
}

async function getAccountForCard(userId) {
  let account = await Account.findOne({ userId, status: 'active' });
  if (account) return account;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const accountNumber = String(crypto.randomInt(100_000_000_000, 999_999_999_999));
    try {
      account = await Account.create({ accountNumber, userId, balance: 0 });
      return account;
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  }
  throw new AppError(503, 'An account could not be created. Please try again.', 'ACCOUNT_CREATION_FAILED');
}

async function sendOtp(mobileNumber, otp) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;
  if (sid && token && from) {
    const body = new URLSearchParams({
      To: `+91${mobileNumber}`,
      From: from,
      Body: `Your ATM mobile verification code is ${otp}. It expires in 5 minutes.`
    });
    try {
      const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body
      });
      if (!response.ok) {
        throw new AppError(502, 'The verification message could not be sent. Please try again later.', 'SMS_DELIVERY_FAILED');
      }
      return { deliveryMode: 'sms' };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AppError(502, 'The verification message could not be sent. Please try again later.', 'SMS_DELIVERY_FAILED');
    }
  }

  if (sid || token || from) {
    throw new AppError(503, 'SMS gateway configuration is incomplete.', 'SMS_CONFIGURATION_INCOMPLETE');
  }
  if (process.env.NODE_ENV === 'production' || process.env.OTP_MOCK_MODE === 'false') {
    throw new AppError(503, 'Mobile verification is unavailable because SMS delivery is not configured.', 'SMS_UNAVAILABLE');
  }
  return { deliveryMode: 'mock', mockOtp: otp };
}

async function createOtpChallenge(userId, card) {
  const previous = await MobileVerification.findOne({
    userId,
    cardId: card._id,
    status: { $in: ['pending', 'verified'] }
  }).sort({ createdAt: -1 });
  const now = new Date();
  if (previous?.status === 'pending' && previous.expiresAt <= now) {
    previous.status = 'locked';
    await previous.save();
  } else if (previous?.status === 'pending'
    && now.getTime() - previous.lastSentAt.getTime() < OTP_COOLDOWN_MS) {
    const waitSeconds = Math.ceil((OTP_COOLDOWN_MS - (now.getTime() - previous.lastSentAt.getTime())) / 1000);
    throw new AppError(429, `Please wait ${waitSeconds} seconds before requesting another code.`, 'OTP_COOLDOWN');
  }

  const otp = String(crypto.randomInt(100_000, 1_000_000));
  const expiresAt = new Date(now.getTime() + OTP_LIFETIME_MS);
  const delivery = await sendOtp(card.mobileNumber, otp);
  if (previous) {
    previous.status = 'locked';
    await previous.save();
  }
  const verification = await MobileVerification.create({
    userId,
    cardId: card._id,
    otpHash: hashOtp(otp),
    status: 'pending',
    attempts: 0,
    lastSentAt: now,
    expiresAt,
    deleteAt: new Date(expiresAt.getTime() + VERIFIED_LIFETIME_MS)
  });
  return { verification, delivery };
}

export async function getMyCard(userId) {
  const card = await Card.findOne({ userId }).select('+mobileNumber');
  if (!card?.last4 || !card.mobileNumber || !card.cardholderName) return null;
  return cardResponse(card);
}

export async function addCard(userId, input) {
  const details = validateCardInput(input);
  const cardHash = hashCardNumber(details.cardNumber);
  const duplicate = await Card.findOne({
    cardNumber: { $in: [cardHash, details.cardNumber] }
  }).select('_id userId');
  const existingUserCard = await Card.findOne({ userId }).select('+cardNumber +mobileNumber');
  if (existingUserCard) {
    const needsMigration = !existingUserCard.last4
      || !existingUserCard.mobileNumber
      || !existingUserCard.cardholderName;
    if (!needsMigration) {
      throw new AppError(409, 'An ATM card is already registered to this account.', 'USER_CARD_EXISTS');
    }
    if (String(existingUserCard.cardNumber) !== cardHash && existingUserCard.cardNumber !== details.cardNumber) {
      throw new AppError(409, 'An ATM card is already registered to this account.', 'USER_CARD_EXISTS');
    }
    if (duplicate && String(duplicate._id) !== String(existingUserCard._id)) {
      throw new AppError(409, 'That ATM card is already registered.', 'CARD_ALREADY_REGISTERED');
    }
    const linkedAccount = existingUserCard.accountId
      ? await Account.findOne({ _id: existingUserCard.accountId, userId })
      : null;
    const account = linkedAccount || await getAccountForCard(userId);
    await Card.updateOne(
      { _id: existingUserCard._id, userId },
      {
        $set: {
          cardNumber: cardHash,
          last4: details.cardNumber.slice(-4),
          cardholderName: details.cardholderName,
          mobileNumber: details.mobileNumber,
          pinHash: await bcrypt.hash(details.pin, 12),
          accountId: account._id,
          expiryDate: details.expiryDate
        }
      }
    );
    return cardResponse(await Card.findById(existingUserCard._id).select('+mobileNumber'));
  }
  if (duplicate) throw new AppError(409, 'That ATM card is already registered.', 'CARD_ALREADY_REGISTERED');

  const account = await getAccountForCard(userId);
  try {
    const card = await Card.create({
      cardNumber: cardHash,
      last4: details.cardNumber.slice(-4),
      cardholderName: details.cardholderName,
      mobileNumber: details.mobileNumber,
      pinHash: await bcrypt.hash(details.pin, 12),
      userId,
      accountId: account._id,
      expiryDate: details.expiryDate,
      status: 'active'
    });
    return cardResponse({ ...card.toObject(), mobileNumber: details.mobileNumber });
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(409, 'That ATM card is already registered.', 'CARD_ALREADY_REGISTERED');
    }
    throw error;
  }
}

export async function beginMobileVerification(userId, mobileNumber) {
  if (typeof mobileNumber !== 'string' || !isValidIndianMobileNumber(mobileNumber)) {
    throw new AppError(400, 'Enter a valid 10-digit Indian mobile number.', 'INVALID_MOBILE_NUMBER');
  }
  const card = await Card.findOne({ userId }).select('+mobileNumber');
  if (!card) throw new AppError(404, 'Register an ATM card before verifying a mobile number.', 'CARD_NOT_FOUND');
  if (card.mobileNumber !== mobileNumber) {
    throw new AppError(400, 'That number does not match the mobile number registered to your ATM card.', 'MOBILE_NUMBER_MISMATCH');
  }
  if (card.status !== 'active' || card.expiryDate <= new Date()) {
    throw new AppError(403, 'This card is not available for mobile verification.', 'CARD_UNAVAILABLE');
  }
  const { verification, delivery } = await createOtpChallenge(userId, card);
  return {
    deliveryMode: delivery.deliveryMode,
    ...(delivery.mockOtp ? { mockOtp: delivery.mockOtp } : {}),
    mobileNumber: maskMobileNumber(card.mobileNumber),
    expiresInSeconds: Math.floor((verification.expiresAt.getTime() - Date.now()) / 1000),
    cooldownSeconds: Math.ceil(OTP_COOLDOWN_MS / 1000)
  };
}

export async function verifyMobileOtp(userId, otp) {
  if (typeof otp !== 'string' || !/^\d{6}$/.test(otp)) {
    throw new AppError(400, 'Enter the 6-digit verification code.', 'INVALID_OTP');
  }
  const verification = await MobileVerification.findOne({
    userId,
    status: 'pending'
  }).sort({ createdAt: -1 }).select('+otpHash');
  if (!verification || verification.expiresAt <= new Date()) {
    throw new AppError(410, 'This verification code has expired. Request a new code.', 'OTP_EXPIRED');
  }
  if (verification.attempts >= MAX_OTP_ATTEMPTS) {
    await MobileVerification.updateOne({ _id: verification._id, status: 'pending' }, { $set: { status: 'locked' } });
    throw new AppError(429, 'Too many incorrect codes. Request a new code to continue.', 'OTP_ATTEMPTS_EXCEEDED');
  }
  const submittedHash = Buffer.from(hashOtp(otp), 'hex');
  const storedHash = Buffer.from(verification.otpHash, 'hex');
  if (!crypto.timingSafeEqual(submittedHash, storedHash)) {
    const updated = await MobileVerification.findOneAndUpdate(
      { _id: verification._id, status: 'pending', attempts: { $lt: MAX_OTP_ATTEMPTS } },
      { $inc: { attempts: 1 } },
      { new: true }
    );
    if (updated?.attempts >= MAX_OTP_ATTEMPTS) {
      await MobileVerification.updateOne(
        { _id: updated._id, status: 'pending' },
        { $set: { status: 'locked' } }
      );
    }
    const locked = !updated || updated.attempts >= MAX_OTP_ATTEMPTS;
    throw new AppError(
      locked ? 429 : 401,
      locked
        ? 'Too many incorrect codes. Request a new code to continue.'
        : 'That verification code is incorrect.',
      locked ? 'OTP_ATTEMPTS_EXCEEDED' : 'INVALID_OTP'
    );
  }

  const verifiedUntil = new Date(Date.now() + VERIFIED_LIFETIME_MS);
  const updated = await MobileVerification.updateOne(
    { _id: verification._id, status: 'pending', expiresAt: { $gt: new Date() } },
    {
      $set: {
        status: 'verified',
        verifiedUntil,
        deleteAt: verifiedUntil
      }
    }
  );
  if (updated.modifiedCount !== 1) {
    throw new AppError(410, 'This verification code has expired or has already been used.', 'OTP_EXPIRED');
  }
  return { verified: true, expiresAt: verifiedUntil };
}

export async function changeCardPin(userId, cardId, currentPin, newPin) {
  if (!isValidAtmPin(currentPin) || !isValidAtmPin(newPin)) {
    throw new AppError(400, 'ATM PIN must contain exactly 4 digits.', 'INVALID_ATM_PIN');
  }
  if (currentPin === newPin) {
    throw new AppError(400, 'Choose a new ATM PIN that differs from your current PIN.', 'PIN_UNCHANGED');
  }
  const card = await Card.findOne({ _id: cardId, userId }).select('+pinHash');
  if (!card) throw new AppError(404, 'Your ATM card could not be found.', 'CARD_NOT_FOUND');
  if (!(await bcrypt.compare(currentPin, card.pinHash))) {
    throw new AppError(401, 'Your current ATM PIN is incorrect.', 'INVALID_CURRENT_PIN');
  }
  card.pinHash = await bcrypt.hash(newPin, 12);
  await card.save();
}
