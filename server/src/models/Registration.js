import mongoose from "mongoose";
const { Schema, Types } = mongoose;

const registrationSchema = new Schema(
  {
    event: { type: Types.ObjectId, ref: "Event", required: true },
    user:  { type: Types.ObjectId, ref: "User" },
    name:  { type: String, required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    idNumber: { type: String },
    attended: { type: Boolean, default: false },
    status: { type: String, enum: ['registered', 'waitlisted', 'cancelled'], default: 'registered' }
  },
  { timestamps: true }
);

  // payment info
  registrationSchema.add({
    paid: { type: Boolean, default: false },
    amountPaid: { type: Number, default: 0 },
    paymentMethod: { type: String, enum: ['card','wallet','none','free'], default: 'none' },
    stripePaymentIntentId: { type: String },
    refunded: { type: Boolean, default: false },
    refundAmount: { type: Number, default: 0 },
    refundAt: { type: Date }
  });

  // certificate / attendance metadata
  registrationSchema.add({
    attended: { type: Boolean, default: false },
    certificateSent: { type: Boolean, default: false },
    certificateSentAt: { type: Date }
  });

  // external visitor flag (for QR code registration without user account)
  registrationSchema.add({
    isExternal: { type: Boolean, default: false },
    visitorPhone: { type: String },
    visitorIdNumber: { type: String }
  });

registrationSchema.index({ event: 1, user: 1 }, { unique: true, sparse: true });

export const Registration = mongoose.models.Registration || mongoose.model("Registration", registrationSchema);
export default Registration;
