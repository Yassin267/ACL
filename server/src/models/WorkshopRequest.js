import mongoose from 'mongoose';
const { Schema, Types } = mongoose;

const wrSchema = new Schema({
  createdBy: { type: Types.ObjectId, ref: 'User', required: true },
  title: { type: String, required: true, trim: true },
  location: { type: String, enum: ['GUC Cairo','GUC Berlin'], required: true },
  shortDescription: { type: String },
  fullAgenda: { type: String },
  faculty: { type: String },
  professors: [{ type: String }],
  requiredBudget: { type: Number },
  fundingSource: { type: String },
  extraResources: { type: String },
  capacity: { type: Number, min: 1 },
  startAt: { type: Date, required: true },
  endAt:   { type: Date, required: true },
  registrationDeadline: { type: Date, required: true },

  status: { type: String, enum: ['pending','accepted','rejected'], default: 'pending' },
  statusNote: { type: String },

  publishedEvent: { type: Types.ObjectId, ref: 'Event' }
}, { timestamps: true });

wrSchema.index({ createdBy: 1 });

export const WorkshopRequest = mongoose.model('WorkshopRequest', wrSchema);
export default WorkshopRequest;
