import mongoose from 'mongoose';
const { Schema, Types } = mongoose;

const vendorReqSchema = new Schema(
  {
    kind: { type: String, enum: ["bazaar", "platform"], required: true },
    vendor: { type: Types.ObjectId, ref: "User", required: true },

    companyName: { type: String, required: true },

    people: [
      {
        name: String,
        email: String,
        ID: String,
        idDocUrl: { type: String },
        idDocMeta: {
          url: { type: String },
          uploadedBy: { type: Types.ObjectId, ref: 'User' },
          uploadedAt: { type: Date }
        },
        requireID: Boolean
      }
    ],

    // bazaar
    bazaarEvent: { type: Types.ObjectId, ref: "Event" },
    boothSize: { type: String, enum: ["2x2", "4x4"] },

    // platform
    locationCells: [{ type: String }],
    durationWeeks: { type: Number, min: 1, max: 4 },
    startAt: { type: Date },

    // negotiation
    lastSuggestedStartAt: { type: Date },
    lastSuggestedDurationWeeks: { type: Number, min: 1, max: 4 },
    vendorSuggestionResponse: { type: String, enum: ["accepted", "rejected", null], default: null },

    // decision
    status: { type: String, enum: ["pending", "accepted", "rejected"], default: "pending" },
    decidedBy: { type: Types.ObjectId, ref: "User" },
    decisionAt: { type: Date },
    decisionNote: { type: String },

    // company validity documents
    taxCardUrl: { type: String },
    logoUrl: { type: String },
    taxCardMeta: {
      url: { type: String },
      uploadedBy: { type: Types.ObjectId, ref: 'User' },
      uploadedAt: { type: Date }
    },
    logoMeta: {
      url: { type: String },
      uploadedBy: { type: Types.ObjectId, ref: 'User' },
      uploadedAt: { type: Date }
    },
    // payment tracking
    stripePaymentIntentId: { type: String },
    paid: { type: Boolean, default: false },
    paidAt: { type: Date },
    amountPaid: { type: Number }
  },
  { timestamps: true }
);

vendorReqSchema.index(
  { kind: 1, vendor: 1, bazaarEvent: 1, status: 1 },
  { partialFilterExpression: { kind: "bazaar", status: { $in: ["pending", "accepted"] } } }
);
vendorReqSchema.index({ kind: 1, status: 1 });
vendorReqSchema.index({ vendor: 1 });

export const VendorRequest = mongoose.model('VendorRequest', vendorReqSchema);
export default VendorRequest;
