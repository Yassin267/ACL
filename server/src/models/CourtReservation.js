import mongoose from "mongoose";

const CourtReservationSchema = new mongoose.Schema(
  {
    type: { type: String, required: true, trim: true }, // "tennis" | "basketball" | "football"
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
  },
  { timestamps: true }
);

// unique per court + slot
CourtReservationSchema.index({ type: 1, startAt: 1, endAt: 1 }, { unique: true });
CourtReservationSchema.index({ user: 1, startAt: 1 });

export const CourtReservation = mongoose.model("CourtReservation", CourtReservationSchema);
export default CourtReservation;
