import mongoose from 'mongoose';
const { Schema, Types } = mongoose;

const pollSchema = new Schema(
  {
    // competing vendor requests
    vendorRequests: [{ type: Types.ObjectId, ref: 'VendorRequest', required: true }],
    
    // conflict details
    locationCells: [{ type: String, required: true }],
    startAt: { type: Date, required: true },
    durationWeeks: { type: Number, required: true },
    
    // voting
    votes: [{
      user: { type: Types.ObjectId, ref: 'User', required: true },
      vendorRequestId: { type: Types.ObjectId, ref: 'VendorRequest', required: true },
      createdAt: { type: Date, default: Date.now }
    }],
    
    // status
    status: { type: String, enum: ['active', 'concluded'], default: 'active' },
    concludedBy: { type: Types.ObjectId, ref: 'User' },
    winnerVendorRequestId: { type: Types.ObjectId, ref: 'VendorRequest' },
    concludedAt: { type: Date }
  },
  { timestamps: true }
);

pollSchema.index({ status: 1, startAt: 1 });
pollSchema.index({ vendorRequests: 1 });

export const Poll = mongoose.model('Poll', pollSchema);
export default Poll;