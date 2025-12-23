import mongoose from "mongoose";
const { Schema, Types } = mongoose;

const notificationSchema = new Schema({
  message: { type: String, required: true },
  recipientRole: { type: String }, // optional role-based recipient (e.g., "EVENT_OFFICE")
  recipientUser: { type: Types.ObjectId, ref: 'User' }, // optional specific user
  meta: { type: Schema.Types.Mixed },
  read: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

export const Notification = mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
