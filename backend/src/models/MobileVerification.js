import mongoose from 'mongoose';

const mobileVerificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    cardId: { type: mongoose.Schema.Types.ObjectId, ref: 'Card', required: true },
    otpHash: { type: String, required: true, select: false },
    status: { type: String, enum: ['pending', 'verified', 'locked'], default: 'pending', index: true },
    attempts: { type: Number, min: 0, default: 0 },
    lastSentAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    verifiedUntil: { type: Date, default: null },
    deleteAt: { type: Date, required: true, index: { expires: 0 } }
  },
  { timestamps: true }
);

mobileVerificationSchema.index({ userId: 1, cardId: 1, status: 1 });

export default mongoose.model('MobileVerification', mobileVerificationSchema);
