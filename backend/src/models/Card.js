import mongoose from 'mongoose';

const cardSchema = new mongoose.Schema(
  {
    cardNumber: { type: String, required: true, unique: true, trim: true, select: false },
    cardholderName: { type: String, required: true, trim: true },
    mobileNumber: { type: String, required: true, select: false },
    last4: { type: String, required: true },
    pinHash: { type: String, required: true, select: false },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true, index: true },
    expiryDate: { type: Date, required: true },
    status: { type: String, enum: ['active', 'blocked', 'expired', 'disabled'], default: 'active' },
    failedAttempts: { type: Number, min: 0, default: 0 },
    blockedUntil: { type: Date, default: null }
  },
  { timestamps: true }
);

export default mongoose.model('Card', cardSchema);
