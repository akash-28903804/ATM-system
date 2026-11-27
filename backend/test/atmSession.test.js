import test from 'node:test';
import assert from 'node:assert/strict';
import { hashSessionToken } from '../src/services/atmSessionService.js';
import { validateRegistration } from '../src/services/authService.js';
import { assertAmount } from '../src/services/transactionService.js';
import { getPasswordRequirements, validateRegistrationInput } from '../../shared/registrationValidation.mjs';
import { isValidAtmPin, isValidCardNumber, isValidIndianMobileNumber } from '../../shared/cardValidation.mjs';
import { hashCardNumber, maskCardNumber, maskMobileNumber, parseExpiryDate, validateCardInput } from '../src/services/cardValidation.js';

test('hashes an ATM session token deterministically without preserving the token', () => {
  const token = 'random-session-token';
  const firstHash = hashSessionToken(token);

  assert.equal(firstHash, hashSessionToken(token));
  assert.notEqual(firstHash, token);
  assert.equal(firstHash.length, 64);
});

test('validates and masks card details without retaining the submitted number', () => {
  assert.equal(isValidCardNumber('4111111111111111'), true);
  assert.equal(isValidCardNumber('4111111111111112'), false);
  assert.equal(isValidCardNumber('411111111111111'), false);
  assert.equal(isValidIndianMobileNumber('9876543210'), true);
  assert.equal(isValidIndianMobileNumber('1234567890'), false);
  assert.equal(maskCardNumber('1111'), '**** **** **** 1111');
  assert.equal(maskMobileNumber('9876543210'), '******3210');

  process.env.CARD_NUMBER_PEPPER = 'test-only-card-number-pepper';
  const hash = hashCardNumber('4111111111111111');
  assert.equal(hash, hashCardNumber('4111111111111111'));
  assert.equal(hash.length, 64);
  assert.notEqual(hash, '4111111111111111');
});

test('accepts only exactly four numeric ATM PIN digits', () => {
  assert.equal(isValidAtmPin('1234'), true);
  for (const pin of ['123', '12345', '123456', '12a4', 1234]) {
    assert.equal(isValidAtmPin(pin), false);
  }
});

test('validates card registration fields and MM/YY expiry values', () => {
  assert.deepEqual(
    Object.keys(validateCardInput({
      cardNumber: '4111111111111111',
      cardholderName: 'Taylor Morgan',
      mobileNumber: '9876543210',
      expiryDate: '12/99',
      pin: '1234'
    })).sort(),
    ['cardNumber', 'cardholderName', 'expiryDate', 'mobileNumber', 'pin']
  );
  assert.throws(() => validateCardInput({
    cardNumber: '4111111111111112',
    cardholderName: 'Taylor Morgan',
    mobileNumber: '9876543210',
    expiryDate: '12/99',
    pin: '1234'
  }), { code: 'INVALID_CARD_NUMBER' });
  assert.throws(() => validateCardInput({
    cardNumber: '4111111111111111',
    cardholderName: 'Taylor Morgan',
    mobileNumber: '1234567890',
    expiryDate: '12/99',
    pin: '1234'
  }), { code: 'INVALID_MOBILE_NUMBER' });
  assert.throws(() => validateCardInput({
    cardNumber: '4111111111111111',
    cardholderName: 'Taylor Morgan',
    mobileNumber: '9876543210',
    expiryDate: '12/99',
    pin: '123456'
  }), {
    code: 'INVALID_ATM_PIN',
    message: 'ATM PIN must contain exactly 4 digits.'
  });
  assert.throws(() => parseExpiryDate('13/30'), { code: 'INVALID_CARD_EXPIRY' });
  assert.throws(() => parseExpiryDate('01/20'), { code: 'CARD_EXPIRED' });
});

test('normalizes valid registration details', () => {
  assert.deepEqual(validateRegistration({
    name: '  Taylor Morgan ',
    username: ' Taylor.M ',
    email: ' TAYLOR@example.com ',
    password: 'StrongPass1!',
    confirmPassword: 'StrongPass1!'
  }), {
    name: 'Taylor Morgan',
    username: 'taylor.m',
    email: 'taylor@example.com',
    password: 'StrongPass1!'
  });
});

test('accepts each supported username character and trims surrounding whitespace', () => {
  for (const username of ['akash123', 'akash_s', 'akash.s', 'akash-s']) {
    assert.equal(validateRegistration({
      name: 'Taylor Morgan',
      username,
      email: 'valid@example.com',
      password: 'StrongPass1!',
      confirmPassword: 'StrongPass1!'
    }).username, username);
  }

  assert.equal(validateRegistration({
    name: 'Taylor Morgan',
    username: '  Akash.S  ',
    email: 'valid@example.com',
    password: 'StrongPass1!',
    confirmPassword: 'StrongPass1!'
  }).username, 'akash.s');
});

test('rejects invalid registration details with field-specific errors', () => {
  const cases = [
    [{ name: '', username: 'validname', email: 'valid@example.com', password: 'StrongPass1!', confirmPassword: 'StrongPass1!' }, 'INVALID_NAME'],
    [{ name: 'Taylor Morgan', username: 'ak', email: 'valid@example.com', password: 'StrongPass1!', confirmPassword: 'StrongPass1!' }, 'INVALID_USERNAME'],
    [{ name: 'Taylor Morgan', username: 'akash s', email: 'valid@example.com', password: 'StrongPass1!', confirmPassword: 'StrongPass1!' }, 'INVALID_USERNAME'],
    [{ name: 'Taylor Morgan', username: 'akash@123', email: 'valid@example.com', password: 'StrongPass1!', confirmPassword: 'StrongPass1!' }, 'INVALID_USERNAME'],
    [{ name: 'Taylor Morgan', username: 'validname', email: 'not-an-email', password: 'StrongPass1!', confirmPassword: 'StrongPass1!' }, 'INVALID_EMAIL'],
    [{ name: 'Taylor Morgan', username: 'validname', email: 'valid@example.com', password: 'weakpass', confirmPassword: 'weakpass' }, 'WEAK_PASSWORD'],
    [{ name: 'Taylor Morgan', username: 'validname', email: 'valid@example.com', password: 'StrongPass1!', confirmPassword: 'StrongPass1' }, 'PASSWORD_MISMATCH'],
    [{ name: 'Taylor123', username: 'validname', email: 'valid@example.com', password: 'StrongPass1!', confirmPassword: 'StrongPass1!' }, 'INVALID_NAME']
  ];

  for (const [input, expectedCode] of cases) {
    assert.throws(() => validateRegistration(input), { code: expectedCode });
  }
});

test('rejects an empty registration form with field-specific errors', () => {
  const { errors } = validateRegistrationInput({});
  assert.deepEqual(Object.keys(errors).sort(), [
    'confirmPassword',
    'email',
    'name',
    'password',
    'username'
  ]);
  assert.throws(() => validateRegistration(null), { code: 'INVALID_NAME' });
});

test('shares the same frontend and backend field validation results', () => {
  const input = {
    name: ' Taylor Morgan ',
    username: ' Akash_s ',
    email: ' TAYLOR@example.com ',
    password: 'StrongPass1!',
    confirmPassword: 'StrongPass1!'
  };
  assert.deepEqual(validateRegistrationInput(input).errors, {});
  assert.deepEqual(getPasswordRequirements(input.password), {
    minLength: true,
    uppercase: true,
    lowercase: true,
    number: true,
    special: true
  });
  assert.deepEqual(validateRegistrationInput({ ...input, username: 'akash s' }).errors, {
    username: 'Username must be 3–32 characters using letters, numbers, dots, underscores, or hyphens.'
  });
  assert.equal(validateRegistrationInput({ ...input, email: 'person@invalid_domain.com' }).errors.email, 'Enter a valid email address.');
});

test('accepts valid transaction amounts and rejects coercible or invalid values', () => {
  assert.doesNotThrow(() => assertAmount(100, 'withdrawal'));
  assert.doesNotThrow(() => assertAmount(1, 'deposit'));

  for (const amount of [-100, 0, 1.5, '100', true, null, Number.NaN]) {
    assert.throws(() => assertAmount(amount, 'deposit'), { code: 'INVALID_AMOUNT' });
  }
  assert.throws(() => assertAmount(150, 'withdrawal'), { code: 'INVALID_AMOUNT' });
});
