import mongoose from 'mongoose';

const accountSchema = new mongoose.Schema(
  {
    accountNumber: { type: String, required: true, unique: true, trim: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    balance: { type: Number, required: true, min: 0, default: 0 },
    status: { type: String, enum: ['active', 'frozen', 'closed'], default: 'active' }
  },
  { timestamps: true }
);

export default mongoose.model('Account', accountSchema);
