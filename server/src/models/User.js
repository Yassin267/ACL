import mongoose from 'mongoose';

export const Roles = {
  STUDENT: 'student',
  STAFF: 'staff',
  TA: 'ta',
  PROFESSOR: 'professor',
  EVENTS_OFFICE: 'events_office',
  // alias expected elsewhere in codebase
  EVENT_OFFICE: 'events_office',
  VENDOR: 'vendor',
  ADMIN: 'admin'
};

const { Schema } = mongoose;

const userSchema = new Schema({
  // support first/last name fields used throughout controllers
  firstName: { type: String, trim: true },
  lastName: { type: String, trim: true },
  // legacy single-field name kept for compatibility but not required
  name: { type: String, trim: true },

  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },

  role: {
    type: String,
    enum: Object.values(Roles),
    default: Roles.STUDENT
  },

  // academic identifiers
  studentId: { type: String },
  staffId: { type: String },

  // vendor/company name
  companyName: { type: String },

  // wallet balance (in smallest currency units or decimals depending on app)
  walletBalance: { type: Number, default: 0 },

  // transaction history (simple ledger for wallet top-ups, payments, refunds)
  transactions: [{
    amount: { type: Number }, // positive = credit to wallet, negative = charge
    type: { type: String }, // e.g. 'topup','event_payment','refund'
    description: { type: String },
    event: { type: Schema.Types.ObjectId, ref: 'Event' },
    status: { type: String, default: 'ok' },
    sourceId: { type: String }, // optional id to dedupe (stripe_pi_... / refund_...)
    createdAt: { type: Date, default: Date.now }
  }],

  // verification / account flags
  mustVerifyMail: { type: Boolean, default: false },
  verified: { type: Boolean, default: false },
  blocked: { type: Boolean, default: false },
  // email verification window
  emailVerificationToken: { type: String },
  emailVerificationExpires: { type: Date },
    // simplified favorites: only Event IDs
  favorites: [{ type: Schema.Types.ObjectId, ref: 'Event' }],

  // Subscription system
  isSubscribed: { type: Boolean, default: false },
  subscriptionStartDate: { type: Date },
  subscriptionEndDate: { type: Date }
}, { timestamps: true });

// ensure model created only once (nodemon safe)
const User = mongoose.models.User || mongoose.model('User', userSchema);

// export both named and default so all import styles work
export { User };
export default User;
