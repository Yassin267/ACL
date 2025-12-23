import mongoose from 'mongoose';
import { Roles } from './User.js';
const { Schema, Types } = mongoose;

export const EVENT_TYPES = ['workshop','trip','bazaar','platform','conference'];

const eventSchema = new Schema({
  type: { type: String, enum: EVENT_TYPES, required: true },
  creator: { type: Types.ObjectId, ref: 'User' },

  title: { type: String, required: true, trim: true },
  location: { type: String },
  description: { type: String },

  startAt: { type: Date, required: true },
  endAt: { type: Date, required: true },

  capacity: { type: Number },
  registrationDeadline: { type: Date },
  price: { type: Number }, // Explicit price field for paid events
  requiredBudget: { type: Number },

  fullAgenda: { type: String },
  faculty: { type: String },
  professors: [{ type: String }],
  website: { type: String },
  requiredBudget: { type: Number },
  fundingSource: { type: String },
  extraResources: { type: String },

  vendorRequestRef: { type: Types.ObjectId, ref: 'VendorRequest' },
  locationCells: [{ type: String }],
  boothSize: { type: String, enum: ['2x2','4x4'] },

  // Role-based visibility: if provided, only users with one of these roles can see the event
  visibleToRoles: [{ type: String, enum: Object.values(Roles) }],

  // Role-based registration eligibility: if provided, only users with one of these roles may register
  registerableRoles: [{ type: String, enum: Object.values(Roles) }],

  workshopRequestRef: { type: Types.ObjectId, ref: 'WorkshopRequest' },

  archived: { type: Boolean, default: false }, // ← NEW FIELD ADDED
  // vendor payment marker (for vendor-paid bazaar/platform events)
  vendorPaid: { type: Boolean, default: false },
  vendorPaidAt: { type: Date },

  // ratings and comments
  ratings: [{
    user: { type: Types.ObjectId, ref: 'User' },
    score: { type: Number, min: 1, max: 5, required: true },
    createdAt: { type: Date, default: Date.now }
  }],
  comments: [{
    user: { type: Types.ObjectId, ref: 'User' },
    text: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

eventSchema.index({ type: 1, startAt: 1 });
eventSchema.index({ title: 'text', description: 'text', faculty: 'text' });
eventSchema.index({ startAt: 1 });
eventSchema.index({ location: 1 });
eventSchema.index({ type: 1 });

eventSchema.virtual('status').get(function () {
  const now = new Date();
  if (this.startAt > now) return 'upcoming';
  if (this.startAt <= now && this.endAt >= now) return 'live';
  return 'past';
});

export const Event = mongoose.model('Event', eventSchema);
export default Event;
