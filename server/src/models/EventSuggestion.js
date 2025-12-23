import mongoose from 'mongoose';

const eventSuggestionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  },
  description: {
    type: String,
    required: true,
    maxlength: 2000
  },
  category: {
    type: String,
    enum: ['sports', 'cultural', 'academic', 'social', 'workshop', 'other'],
    default: 'other'
  },
  status: {
    type: String,
    enum: ['pending', 'under_review', 'approved', 'rejected'],
    default: 'pending'
  },
  adminNotes: {
    type: String,
    maxlength: 500
  }
}, {
  timestamps: true
});

// Index for faster queries
eventSuggestionSchema.index({ status: 1, createdAt: -1 });
eventSuggestionSchema.index({ user: 1 });

export default mongoose.model('EventSuggestion', eventSuggestionSchema);
