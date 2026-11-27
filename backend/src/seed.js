import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDatabase } from './config/db.js';
import Account from './models/Account.js';
import ATM from './models/ATM.js';
import Card from './models/Card.js';
import User from './models/User.js';
import { DEMO_CARD, LEGACY_SEEDED_DEMO_CARD_NUMBER } from '../../shared/demoCard.mjs';
import { hashCardNumber, isValidAtmPin } from './services/cardValidation.js';

const pin = process.env.DEMO_PIN;
if (!pin) throw new Error('DEMO_PIN is required before running the seed script.');
if (!isValidAtmPin(pin)) throw new Error('DEMO_PIN must contain exactly 4 digits.');
const username = process.env.DEMO_USERNAME;
const password = process.env.DEMO_PASSWORD;
if (!username || !password) throw new Error('DEMO_USERNAME and DEMO_PASSWORD are required before running the seed script.');
if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username) || password.length < 8) {
  throw new Error('Demo username must be 3–32 supported characters and password must be at least 8 characters.');
}

await connectDatabase();
const user = await User.findOneAndUpdate(
  { email: 'alex.morgan@example.test' },
  {
    $set: {
      username: username.toLowerCase(),
      passwordHash: await bcrypt.hash(password, 12),
      name: 'Alex Morgan',
      email: 'alex.morgan@example.test',
      status: 'active'
    }
  },
  { upsert: true, new: true, setDefaultsOnInsert: true }
);
const account = await Account.findOneAndUpdate(
  { accountNumber: '1000456789' },
  {
    $set: { userId: user._id, status: 'active' },
    $setOnInsert: { accountNumber: '1000456789', balance: 25000 }
  },
  { upsert: true, new: true, setDefaultsOnInsert: true }
);
const demoCardNumber = DEMO_CARD.cardNumber;
const demoCardHash = hashCardNumber(demoCardNumber);
const legacyDemoCardHash = hashCardNumber(LEGACY_SEEDED_DEMO_CARD_NUMBER);
let demoCard = await Card.findOne({ cardNumber: demoCardHash });
if (!demoCard) {
  demoCard = await Card.findOne({ cardNumber: legacyDemoCardHash });
}
if (!demoCard) {
  demoCard = await Card.findOne({ cardNumber: demoCardNumber }).select('+cardNumber');
}
if (!demoCard) {
  demoCard = await Card.findOne({ cardNumber: LEGACY_SEEDED_DEMO_CARD_NUMBER }).select('+cardNumber');
}
const [expiryMonth, expiryShortYear] = DEMO_CARD.expiryDate.split('/').map(Number);
const demoExpiryDate = new Date(Date.UTC(2000 + expiryShortYear, expiryMonth, 0, 23, 59, 59, 999));
await Card.findOneAndUpdate(
  demoCard ? { _id: demoCard._id } : { cardNumber: demoCardHash },
  {
    $set: {
      cardNumber: demoCardHash,
      last4: demoCardNumber.slice(-4),
      cardholderName: DEMO_CARD.cardholderName,
      mobileNumber: '9876543210',
      pinHash: await bcrypt.hash(pin, 12),
      userId: user._id,
      accountId: account._id,
      expiryDate: demoExpiryDate,
      status: 'active',
      failedAttempts: 0,
      blockedUntil: null
    }
  },
  { upsert: true, new: true, setDefaultsOnInsert: true }
);
await ATM.findOneAndUpdate(
  { atmId: process.env.ATM_ID || 'DEMO-ATM-001' },
  {
    $set: { location: 'Central Avenue Demo Branch' },
    $setOnInsert: { cashInventory: new Map([['500', 100], ['200', 100], ['100', 100]]) }
  },
  { upsert: true, new: true, setDefaultsOnInsert: true }
);

console.log('Demo data is ready.');
await mongoose.disconnect();
