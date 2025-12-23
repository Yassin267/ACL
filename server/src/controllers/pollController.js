import { Poll } from '../models/Poll.js';
import { VendorRequest } from '../models/VendorRequest.js';
import dayjs from 'dayjs';

function windowFor(startAt, durationWeeks) {
  const start = dayjs(startAt);
  const end = start.add(durationWeeks, 'week');
  return { start: start.toDate(), end: end.toDate() };
}

// Auto-create poll when conflict detected
export async function createPollIfConflict(newVendorRequestId, locationCells, startAt, durationWeeks) {
  try {
    console.log('🔍 createPollIfConflict called with:', {
      newVendorRequestId,
      locationCells,
      startAt,
      durationWeeks
    });

    // Get the new request details
    const newRequest = await VendorRequest.findById(newVendorRequestId);
    if (!newRequest) {
      console.log('❌ New request not found');
      return null;
    }

    const newVendorId = newRequest.vendor.toString();
    console.log('New vendor ID:', newVendorId);

    // Calculate time window
    const startDate = new Date(startAt);
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + durationWeeks * 7);

    // Find pending requests from DIFFERENT vendors with overlapping cells, dates, and duration
    const conflictingRequests = await VendorRequest.find({
      kind: 'platform',
      status: 'pending',
      _id: { $ne: newVendorRequestId },
      vendor: { $ne: newVendorId },
      locationCells: { $in: locationCells },
      startAt: startDate,
      durationWeeks: durationWeeks,
      pollId: { $exists: false }  // Not already in a poll
    });

    console.log('Found', conflictingRequests.length, 'conflicting requests');
    conflictingRequests.forEach(r => {
      console.log(' -', r.companyName, 'Vendor:', r.vendor);
    });

    // Create poll if exactly 1 conflict found (2 vendors total)
    if (conflictingRequests.length === 1) {
      const otherRequestId = conflictingRequests[0]._id;
      
      console.log('✅ Creating poll between vendor', newVendorId, 'and', conflictingRequests[0].vendor);

      const poll = await Poll.create({
        vendorRequests: [newVendorRequestId, otherRequestId],
        locationCells: locationCells,
        startAt: startDate,
        durationWeeks: durationWeeks,
        status: 'active'
      });

      // Update both requests with pollId
      await VendorRequest.updateMany(
        { _id: { $in: [newVendorRequestId, otherRequestId] } },
        { pollId: poll._id }
      );

      console.log('✅ POLL CREATED:', poll._id);
      return poll;
    }

    if (conflictingRequests.length > 1) {
      console.log('⚠️ Multiple conflicts found - admin will decide');
    }

    return null;
  } catch (error) {
    console.error('❌ Error in createPollIfConflict:', error.message);
    console.error(error);
    return null;
  }
}

export async function getActivePolls(req, res, next) {
  try {
    const polls = await Poll.find({ status: 'active' })
      .populate({
        path: 'vendorRequests',
        select: 'vendor companyName boothSize locationCells startAt durationWeeks people',
        populate: { path: 'vendor', select: 'companyName' }
      })
      .sort({ createdAt: -1 });

    console.log('📊 Found', polls.length, 'active polls');
    res.json(polls);
  } catch (e) { next(e); }
}

export async function voteOnPoll(req, res, next) {
  try {
    const { pollId } = req.params;
    const { vendorRequestId } = req.body;
    const userId = req.user.id;

    console.log('🗳️ Vote attempt:', { 
      pollId, 
      vendorRequestId, 
      userId,
      vendorRequestIdType: typeof vendorRequestId
    });

    const allowedRoles = ['student', 'staff', 'ta', 'professor'];
    if (!allowedRoles.includes(String(req.user.role || '').toLowerCase())) {
      console.log('❌ Role not allowed:', req.user.role);
      return res.status(403).json({ message: 'Only students, staff, TAs, and professors can vote' });
    }

    const poll = await Poll.findById(pollId)
      .populate({
        path: 'vendorRequests',
        select: 'vendor companyName boothSize locationCells startAt durationWeeks people',
        populate: { path: 'vendor', select: 'companyName' }
      });
    
    console.log('Poll found:', !!poll);
    console.log('Poll vendorRequests:', poll?.vendorRequests.map(v => v._id.toString()));
    
    if (!poll) return res.status(404).json({ message: 'Poll not found' });
    if (poll.status !== 'active') return res.status(400).json({ message: 'Poll is closed' });

    const vrMatch = poll.vendorRequests.some(vr => vr._id.toString() === vendorRequestId.toString());
    console.log('vendorRequestId match:', vrMatch, 'checking:', vendorRequestId, 'against:', poll.vendorRequests.map(v => v._id.toString()));
    
    if (!vrMatch) {
      return res.status(400).json({ message: 'Invalid vendor request for this poll' });
    }

    const existingVote = poll.votes.find(v => v.user.toString() === userId);
    if (existingVote) {
      existingVote.vendorRequestId = vendorRequestId;
      existingVote.createdAt = new Date();
    } else {
      poll.votes.push({ user: userId, vendorRequestId });
    }

    await poll.save();
    
    // Re-fetch to return fully populated data
    const updatedPoll = await Poll.findById(pollId)
      .populate({
        path: 'vendorRequests',
        select: 'vendor companyName boothSize locationCells startAt durationWeeks people',
        populate: { path: 'vendor', select: 'companyName' }
      })
      .populate('votes.user', 'firstName lastName email');
    
    console.log('✅ Vote recorded');
    res.json(updatedPoll);
  } catch (e) { 
    console.error('❌ Vote error:', e);
    next(e); 
  }
}

export async function concludePoll(req, res, next) {
  try {
    const { pollId } = req.params;
    const poll = await Poll.findById(pollId)
      .populate({
        path: 'vendorRequests',
        select: 'vendor companyName boothSize locationCells startAt durationWeeks people',
        populate: { path: 'vendor', select: 'companyName' }
      });

    if (!poll) return res.status(404).json({ message: 'Poll not found' });
    if (poll.status !== 'active') return res.status(400).json({ message: 'Poll already concluded' });

    // Count votes for each vendor request
    const voteCounts = {};
    poll.vendorRequests.forEach(vr => {
      voteCounts[vr._id] = 0;
    });
    poll.votes.forEach(v => {
      voteCounts[v.vendorRequestId]++;
    });

    console.log('📊 Vote counts:', voteCounts);

    // Find winner (most votes)
    const winnerRequestId = Object.keys(voteCounts).reduce((a, b) => 
      voteCounts[a] > voteCounts[b] ? a : b
    );

    console.log('🏆 Winner request ID:', winnerRequestId, 'with', voteCounts[winnerRequestId], 'votes');

    // Accept winner
    await VendorRequest.findByIdAndUpdate(winnerRequestId, {
      status: 'accepted',
      pollId: null
    });

    // Set losers back to pending (not rejected!)
    const loserIds = poll.vendorRequests
      .map(vr => vr._id.toString())
      .filter(id => id !== winnerRequestId.toString());

    await VendorRequest.updateMany(
      { _id: { $in: loserIds } },
      { status: 'pending', pollId: null }
    );

    console.log('✅ Losers set back to pending:', loserIds.length, 'requests');

    // Update poll
    poll.status = 'concluded';
    poll.winnerVendorRequestId = winnerRequestId;
    await poll.save();

    console.log('✅ Poll concluded');
    res.json(poll);
  } catch (e) { 
    console.error('❌ Conclude error:', e);
    next(e); 
  }
}

export async function getPollDetails(req, res, next) {
  try {
    const { pollId } = req.params;
    const poll = await Poll.findById(pollId)
      .populate({
        path: 'vendorRequests',
        select: 'vendor companyName boothSize locationCells startAt durationWeeks people',
        populate: { path: 'vendor', select: 'companyName' }
      })
      .populate('votes.user', 'firstName lastName email');

    if (!poll) return res.status(404).json({ message: 'Poll not found' });

    const votesByVendor = {};
    poll.vendorRequests.forEach(vr => {
      votesByVendor[vr._id.toString()] = 0;
    });
    poll.votes.forEach(v => {
      const vId = v.vendorRequestId.toString();
      votesByVendor[vId]++;
    });

    res.json({
      ...poll.toObject(),
      votesByVendor
    });
  } catch (e) { next(e); }
}

export default {
  createPollIfConflict,
  getActivePolls,
  voteOnPoll,
  concludePoll,
  getPollDetails
};