import mongoose from 'mongoose';
const { Schema, Types } = mongoose;

const vendorLoyaltySchema = new Schema({
  vendor: { type: Types.ObjectId, ref: 'User', required: true, index: true },
  discountRate: { type: Number, min: 0, max: 100, required: true },
  promoCode: { type: String },
  // Vendor-provided terms text (e.g. "Only on weekends")
  termsText: { type: String, required: true, maxlength: 2000 },
  active: { type: Boolean, default: true, index: true },
  cancelledAt: { type: Date }
}, { timestamps: true });

vendorLoyaltySchema.index({ vendor: 1, active: 1 });

export const VendorLoyalty = mongoose.model('VendorLoyalty', vendorLoyaltySchema);
export default VendorLoyalty;
