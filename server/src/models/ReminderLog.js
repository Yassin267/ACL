import mongoose from 'mongoose';
const { Schema, Types } = mongoose;

const reminderLogSchema = new Schema({
  eventId: { type: Types.ObjectId, ref: 'Event', required: true },
  timeframe: { type: String, required: true }, // e.g. '1 hour' or '1 day'
  sentAt: { type: Date, default: Date.now }
});

export const ReminderLog = mongoose.models.ReminderLog || mongoose.model('ReminderLog', reminderLogSchema);
