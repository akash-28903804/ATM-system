import mongoose from 'mongoose';

const atmSessionSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true, unique: true },
    sessionTokenHash: { type: String, required: true, unique: true, select: false },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    cardId: { type: mongoose.Schema.Types.ObjectId, ref: 'Card', required: true },
    accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true },
    mobileVerificationId: { type: mongoose.Schema.Types.ObjectId, ref: 'MobileVerification', required: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    status: { type: String, enum: ['active', 'ended', 'expired'], default: 'active', index: true }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

atmSessionSchema.index({ userId: 1, status: 1 });

export default mongoose.model('AtmSession', atmSessionSchema);
