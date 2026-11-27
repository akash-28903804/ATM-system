import mongoose from 'mongoose';

const atmSchema = new mongoose.Schema(
  {
    atmId: { type: String, required: true, unique: true, trim: true },
    location: { type: String, required: true, trim: true },
    cashInventory: {
      type: Map,
      of: { type: Number, min: 0, validate: Number.isInteger },
      required: true,
      validate: {
        validator(inventory) {
          const denominations = ['500', '200', '100'];
          return denominations.every((note) => Number.isInteger(inventory.get(note)))
            && [...inventory.keys()].every((note) => denominations.includes(note));
        },
        message: 'Cash inventory must use integer note counts for 500, 200, and 100.'
      }
    }
  },
  { timestamps: true }
);

export default mongoose.model('ATM', atmSchema);
