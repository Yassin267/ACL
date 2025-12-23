import mongoose from 'mongoose';
import Comment from '../models/Comment.js';
import User from '../models/User.js';
import { sendWarningEmail } from '../services/mailer.js';
import { Registration } from '../models/Registration.js';
import { Event } from '../models/Event.js';

export async function getEventComments(req, res) {
  try {
    const { eventId } = req.params;
    
    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({ message: 'Invalid event id' });
    }

    const comments = await Comment.find({ event: eventId })
      .populate('user', 'name firstName lastName email role')
      .sort({ createdAt: -1 });

    return res.json({ comments });
  } catch (err) {
    console.error('Get comments error:', err);
    return res.status(500).json({ message: err.message });
  }
}

export async function deleteComment(req, res) {
  if (!req.user || (req.user.role || '').toLowerCase() !== 'admin') {
    return res.status(403).json({ message: 'Admin required' });
  }

  const { id } = req.params;
  const { reason } = req.body || {};
  
  try {
    const comment = await Comment.findById(id).populate('user', 'email name username firstName lastName role');
    if (!comment) return res.status(404).json({ message: 'Comment not found' });

    console.log('📌 Deleting comment:', comment._id);
    console.log('📌 User email:', comment.user?.email);
    console.log('📌 User first name:', comment.user?.firstName);

    await Comment.deleteOne({ _id: id });

    // Send warning email
    if (comment.user?.email) {
      console.log('📧 Attempting to send warning email...');
      sendWarningEmail(comment.user, comment)
        .then(() => console.log('✅ Email sent successfully'))
        .catch(err => console.error('❌ Email failed:', err.message));
    } else {
      console.log('⚠️ No email found for user');
    }

    return res.json({ message: 'Comment deleted' });
  } catch (err) {
    console.error('❌ Delete error:', err);
    return res.status(500).json({ message: err.message });
  }
}

export async function blockUser(req, res) {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) return res.status(400).json({ message: 'Invalid user id' });
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: 'User not found' });
    user.blocked = true;
    await user.save();
    return res.json({ message: 'User blocked', userId });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
}

export async function createComment(req, res) {
  try {
    const { eventId } = req.params;
    const { text } = req.body;
    
    if (!mongoose.Types.ObjectId.isValid(eventId)) {
      return res.status(400).json({ message: 'Invalid event id' });
    }
    if (!text || text.trim() === '') {
      return res.status(400).json({ message: 'Comment text required' });
    }

    // role restriction: only allowed academic roles may comment
    const role = String(req.user?.role || '').toLowerCase();
    const allowed = new Set(['student','staff','ta','professor']);
    if (!allowed.has(role)) return res.status(403).json({ message: 'Only students/staff/TA/professors may comment on events' });

    // require that the user registered; allow commenting if marked attended or if event already ended
    const registration = await Registration.findOne({ event: eventId, user: req.user._id });
    if (!registration) {
      return res.status(403).json({ message: 'You must register for the event to comment on it' });
    }

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    // Allow commenting if: (1) attended flag is true, OR (2) event has ended
    const now = new Date();
    const eventEnded = event.endAt && new Date(event.endAt) < now;
    if (!registration.attended && !eventEnded) {
      return res.status(403).json({ message: 'You must attend the event or wait until it ends to comment on it' });
    }

    const comment = new Comment({
      event: eventId,
      user: req.user._id,
      text: text.trim()
    });
    
    await comment.save();
    await comment.populate('user', 'name firstName lastName email role');
    
    return res.status(201).json({ comment });
  } catch (err) {
    console.error('Create comment error:', err);
    return res.status(500).json({ message: err.message });
  }
}

// also export default for routes that expect a default import
export default { getEventComments, deleteComment, blockUser };