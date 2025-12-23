import mongoose from 'mongoose';
const { Schema } = mongoose;

const gymSessionSchema = new Schema(
  {
    type: { type: String, required: true, trim: true },
    date: { type: Date, required: true },
    durationMinutes: { type: Number, required: true, min: 15, max: 240 },
    maxParticipants: { type: Number, required: true, min: 1 },
    createdBy: { type: mongoose.Types.ObjectId, ref: 'User', required: true },
    participants: [{ type: mongoose.Types.ObjectId, ref: 'User' }],
    waitlist: [{ type: mongoose.Types.ObjectId, ref: 'User' }]
  },
  { timestamps: true }
);

gymSessionSchema.index({ date: 1 });
export const GymSession = mongoose.model('GymSession', gymSessionSchema);
export default GymSession;
