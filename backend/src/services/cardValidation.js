import crypto from 'node:crypto';
import AppError from './AppError.js';
import { isValidAtmPin, isValidCardNumber, isValidIndianMobileNumber } from '../../../shared/cardValidation.mjs';

export { isValidAtmPin, isValidCardNumber, isValidIndianMobileNumber };

export function hashCardNumber(cardNumber) {
  const pepper = process.env.CARD_NUMBER_PEPPER || process.env.JWT_SECRET;
  if (!pepper) throw new Error('JWT_SECRET must be configured before card numbers can be stored.');
  return crypto.createHmac('sha256', pepper).update(cardNumber).digest('hex');
}

export function parseExpiryDate(value) {
  if (typeof value !== 'string' || !/^(0[1-9]|1[0-2])\/\d{2}$/.test(value)) {
    throw new AppError(400, 'Enter a valid card expiry date in MM/YY format.', 'INVALID_CARD_EXPIRY');
  }
  const [month, shortYear] = value.split('/').map(Number);
  const year = 2000 + shortYear;
  const expiryDate = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  if (expiryDate <= new Date()) {
    throw new AppError(400, 'The card expiry date must be in the future.', 'CARD_EXPIRED');
  }
  return expiryDate;
}

export function validateCardInput(input) {
  const cardNumber = typeof input?.cardNumber === 'string' ? input.cardNumber.trim() : '';
  const cardholderName = typeof input?.cardholderName === 'string' ? input.cardholderName.trim() : '';
  const mobileNumber = typeof input?.mobileNumber === 'string' ? input.mobileNumber.trim() : '';
  const pin = typeof input?.pin === 'string' ? input.pin : '';

  if (!isValidCardNumber(cardNumber)) {
    throw new AppError(400, 'Enter a valid 16-digit ATM card number.', 'INVALID_CARD_NUMBER');
  }
  if (!cardholderName || cardholderName.length > 80 || !/^[\p{L}\p{M} .'-]+$/u.test(cardholderName)) {
    throw new AppError(400, 'Enter a valid cardholder name.', 'INVALID_CARDHOLDER_NAME');
  }
  if (!isValidIndianMobileNumber(mobileNumber)) {
    throw new AppError(400, 'Enter a valid 10-digit Indian mobile number.', 'INVALID_MOBILE_NUMBER');
  }
  if (!isValidAtmPin(pin)) {
    throw new AppError(400, 'ATM PIN must contain exactly 4 digits.', 'INVALID_ATM_PIN');
  }

  return {
    cardNumber,
    cardholderName,
    mobileNumber,
    pin,
    expiryDate: parseExpiryDate(input?.expiryDate)
  };
}

export function maskCardNumber(last4) {
  return `**** **** **** ${last4}`;
}

export function maskMobileNumber(mobileNumber) {
  return `******${mobileNumber.slice(-4)}`;
}
