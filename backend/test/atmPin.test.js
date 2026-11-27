import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import Account from '../src/models/Account.js';
import AtmSession from '../src/models/AtmSession.js';
import Card from '../src/models/Card.js';
import MobileVerification from '../src/models/MobileVerification.js';
import { createAtmSession } from '../src/controllers/atmController.js';
import { authenticateCard } from '../src/services/atmSessionService.js';
import { changeCardPin } from '../src/services/cardManagementService.js';
import { validateCardInput } from '../src/services/cardValidation.js';

const VALID_CARD_NUMBER = '4111111111111111';

test('card registration accepts a four-digit PIN and rejects a six-digit PIN', () => {
  const details = validateCardInput({
    cardNumber: VALID_CARD_NUMBER,
    cardholderName: 'Taylor Morgan',
    mobileNumber: '9876543210',
    expiryDate: '12/99',
    pin: '1234'
  });
  assert.equal(details.pin, '1234');

  assert.throws(() => validateCardInput({
    cardNumber: VALID_CARD_NUMBER,
    cardholderName: 'Taylor Morgan',
    mobileNumber: '9876543210',
    expiryDate: '12/99',
    pin: '123456'
  }), {
    code: 'INVALID_ATM_PIN',
    message: 'ATM PIN must contain exactly 4 digits.'
  });
});

test('ATM authentication rejects a non-four-digit PIN before database access', async () => {
  let error;
  await createAtmSession(
    { body: { cardNumber: VALID_CARD_NUMBER, pin: '123456' }, auth: { userId: 'user-id' } },
    {},
    (nextError) => { error = nextError; }
  );
  assert.equal(error?.code, 'INVALID_ATM_PIN');
  assert.equal(error?.message, 'ATM PIN must contain exactly 4 digits.');
});

test('ATM authentication verifies a four-digit PIN against the stored bcrypt hash', async (t) => {
  const originals = {
    cardFindOne: Card.findOne,
    cardUpdateOne: Card.updateOne,
    accountFindOne: Account.findOne,
    mobileFindOne: MobileVerification.findOne,
    sessionUpdateMany: AtmSession.updateMany,
    sessionCreate: AtmSession.create,
    cardNumberPepper: process.env.CARD_NUMBER_PEPPER
  };
  t.after(() => {
    Card.findOne = originals.cardFindOne;
    Card.updateOne = originals.cardUpdateOne;
    Account.findOne = originals.accountFindOne;
    MobileVerification.findOne = originals.mobileFindOne;
    AtmSession.updateMany = originals.sessionUpdateMany;
    AtmSession.create = originals.sessionCreate;
    if (originals.cardNumberPepper === undefined) delete process.env.CARD_NUMBER_PEPPER;
    else process.env.CARD_NUMBER_PEPPER = originals.cardNumberPepper;
  });

  process.env.CARD_NUMBER_PEPPER = 'test-only-card-number-pepper';
  const card = {
    _id: 'card-id',
    userId: 'user-id',
    accountId: 'account-id',
    status: 'active',
    expiryDate: new Date(Date.now() + 86_400_000),
    blockedUntil: null,
    failedAttempts: 0,
    pinHash: await bcrypt.hash('1234', 4)
  };
  Card.findOne = () => ({ select: async () => card });
  Card.updateOne = async () => ({});
  Account.findOne = async () => ({ accountNumber: '1000456789' });
  MobileVerification.findOne = () => ({ sort: async () => ({ _id: 'verification-id' }) });
  AtmSession.updateMany = async () => ({});
  AtmSession.create = async () => ({});

  const result = await authenticateCard({ userId: 'user-id', cardNumber: VALID_CARD_NUMBER, pin: '1234' });
  assert.equal(result.account.accountNumber, '1000456789');
  assert.equal(typeof result.token, 'string');
  assert.ok(result.token.length > 0);
});

test('changing an ATM PIN verifies and re-hashes four-digit PINs', async (t) => {
  const originalFindOne = Card.findOne;
  t.after(() => {
    Card.findOne = originalFindOne;
  });

  const card = {
    pinHash: await bcrypt.hash('1234', 4),
    async save() {}
  };
  Card.findOne = () => ({ select: async () => card });

  await changeCardPin('user-id', 'card-id', '1234', '5678');
  assert.equal(await bcrypt.compare('5678', card.pinHash), true);
  assert.equal(await bcrypt.compare('1234', card.pinHash), false);
  await assert.rejects(
    changeCardPin('user-id', 'card-id', '123456', '5678'),
    { code: 'INVALID_ATM_PIN', message: 'ATM PIN must contain exactly 4 digits.' }
  );
});
