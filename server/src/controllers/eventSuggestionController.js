import EventSuggestion from '../models/EventSuggestion.js';

/**
 * @desc    Create a new event suggestion
 * @route   POST /api/suggestions
 * @access  Private (authenticated users)
 */
export const createSuggestion = async (req, res, next) => {
  try {
    const { title, description, category } = req.body;

    if (!title || !description) {
      return res.status(400).json({ 
        success: false, 
        message: 'Title and description are required' 
      });
    }

    const suggestion = await EventSuggestion.create({
      user: req.user._id,
      title,
      description,
      category: category || 'other'
    });

    await suggestion.populate('user', 'name email');

    res.status(201).json({
      success: true,
      data: suggestion,
      message: 'Suggestion submitted successfully'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all event suggestions (for admin/EO)
 * @route   GET /api/suggestions
 * @access  Private (admin/event_office)
 */
export const getAllSuggestions = async (req, res, next) => {
  try {
    const { status } = req.query;
    
    const filter = {};
    if (status) {
      filter.status = status;
    }

    const suggestions = await EventSuggestion.find(filter)
      .populate('user', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: suggestions.length,
      data: suggestions
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get my suggestions (for logged-in user)
 * @route   GET /api/suggestions/my
 * @access  Private
 */
export const getMySuggestions = async (req, res, next) => {
  try {
    const suggestions = await EventSuggestion.find({ user: req.user._id })
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: suggestions.length,
      data: suggestions
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update suggestion status (admin/EO only)
 * @route   PATCH /api/suggestions/:id
 * @access  Private (admin/event_office)
 */
export const updateSuggestion = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, adminNotes } = req.body;

    if (!status) {
      return res.status(400).json({ 
        success: false, 
        message: 'Status is required' 
      });
    }

    const suggestion = await EventSuggestion.findById(id).populate('user', 'name email firstName lastName');
    
    if (!suggestion) {
      return res.status(404).json({ 
        success: false, 
        message: 'Suggestion not found' 
      });
    }

    const wasApproved = status === 'approved' && suggestion.status !== 'approved';

    suggestion.status = status;
    if (adminNotes) {
      suggestion.adminNotes = adminNotes;
    }

    await suggestion.save();

    // If approved, send notification and email to user
    if (wasApproved) {
      try {
        const { Notification } = await import('../models/Notification.js');
        const { sendMail } = await import('../services/mailer.js');

        // Send email to suggester
        const userEmail = suggestion.user.email;
        const userName = suggestion.user.firstName || suggestion.user.name || 'Campus Member';
        await sendMail(
          userEmail,
          `✅ Your Event Suggestion Was Approved!`,
          `<p>Hi ${userName},</p>
           <p>Great news! Your event suggestion <strong>"${suggestion.title}"</strong> has been approved!</p>
           <p><strong>Suggestion Details:</strong></p>
           <ul>
             <li><strong>Title:</strong> ${suggestion.title}</li>
             <li><strong>Category:</strong> ${suggestion.category}</li>
             <li><strong>Description:</strong> ${suggestion.description}</li>
           </ul>
           <p>The Event Office team will now create the event based on your suggestion. You'll be notified once it's live!</p>
           <p>Thank you for your great suggestion!</p>`
        );

        // Create in-app notification
        await Notification.create({
          message: `✅ Your event suggestion "${suggestion.title}" was approved!`,
          recipientUser: suggestion.user._id,
          meta: { suggestionId: suggestion._id, action: 'suggestion_approved' }
        });

        console.log(`✅ Suggestion #${id} approved and user notified`);
      } catch (notificationErr) {
        console.error('Failed to send notification:', notificationErr.message);
        // Don't fail the suggestion update if notification fails
      }
    }

    await suggestion.populate('user', 'name email');

    res.json({
      success: true,
      data: suggestion
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a suggestion
 * @route   DELETE /api/suggestions/:id
 * @access  Private (admin only)
 */
export const deleteSuggestion = async (req, res, next) => {
  try {
    const { id } = req.params;

    const suggestion = await EventSuggestion.findById(id);
    
    if (!suggestion) {
      return res.status(404).json({ 
        success: false, 
        message: 'Suggestion not found' 
      });
    }

    await suggestion.deleteOne();

    res.json({
      success: true,
      message: 'Suggestion deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};
