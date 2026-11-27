import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema(
  {
    transactionId: { type: String, required: true, unique: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true, index: true },
    atmId: { type: String, required: true },
    type: { type: String, enum: ['withdrawal', 'deposit'], required: true },
    amount: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['success', 'failed'], required: true },
    updatedBalance: { type: Number, min: 0 },
    idempotencyKey: { type: String, required: true },
    failureReason: { type: String, default: null }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

transactionSchema.index({ userId: 1, idempotencyKey: 1 }, { unique: true });
transactionSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.model('Transaction', transactionSchema);
