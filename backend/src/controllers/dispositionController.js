const Call = require('../models/Call');
const CallDisposition = require('../models/CallDisposition');
const Lead = require('../models/Lead');
const Customer = require('../models/Customer');
const FollowUp = require('../models/FollowUp');
const { computeLeadScore } = require('../services/aiInsightsService');
const { createNotification } = require('../services/notificationService');
const { logAudit } = require('../utils/auditLogger');

exports.submitDisposition = async (req, res, next) => {
  try {
    const {
      callId,
      outcome,
      customerResponse,
      sentiment,
      notes,
      leadStatusUpdatedTo,
      followUpRequired,
      followUpDate,
      followUpTime,
    } = req.body;

    if (!callId || !outcome || !customerResponse) {
      return res.status(400).json({
        success: false,
        message: 'Call ID, outcome, and customer response are required for disposition.',
      });
    }

    const call = await Call.findById(callId);
    if (!call) {
      return res.status(404).json({ success: false, message: 'Call record not found.' });
    }

    const existingDisp = await CallDisposition.findOne({ callId });
    if (existingDisp) {
      return res.status(409).json({ success: false, message: 'Disposition already submitted for this call.' });
    }

    let createdFollowUp = null;
    if (followUpRequired && followUpDate) {
      const timeStr = followUpTime || '10:30';
      const scheduledAt = new Date(`${followUpDate}T${timeStr}:00`);
      createdFollowUp = await FollowUp.create({
        title: `Follow-up: ${call.customerName} (${outcome})`,
        leadId: call.leadId || null,
        customerId: call.customerId || null,
        callId: call._id,
        employeeId: req.user._id,
        branchId: call.branchId,
        teamId: call.teamId || null,
        scheduledAt: Number.isNaN(scheduledAt.getTime()) ? new Date(Date.now() + 86400000) : scheduledAt,
        priority: outcome === 'Interested' || outcome === 'Call Back' ? 'High' : 'Medium',
        status: 'pending',
        notes: notes || customerResponse,
      });

      await createNotification({
        recipientId: req.user._id,
        branchId: call.branchId,
        type: 'upcoming_followup',
        title: 'Follow-up Scheduled',
        message: `Follow-up with ${call.customerName} scheduled for ${followUpDate} ${timeStr}`,
        link: '/follow-ups',
      });
    }

    const disposition = await CallDisposition.create({
      callId: call._id,
      leadId: call.leadId || null,
      customerId: call.customerId || null,
      employeeId: req.user._id,
      branchId: call.branchId,
      outcome,
      customerResponse: customerResponse.trim(),
      sentiment: sentiment || 'Neutral',
      notes: notes || '',
      leadStatusUpdatedTo: leadStatusUpdatedTo || '',
      followUpRequired: Boolean(followUpRequired),
      followUpDate: followUpDate || '',
      followUpTime: followUpTime || '',
      followUpId: createdFollowUp?._id || null,
    });

    call.dispositionCompleted = true;
    call.dispositionId = disposition._id;
    await call.save();

    if (call.leadId) {
      const lead = await Lead.findById(call.leadId);
      if (lead) {
        lead.lastContactedDate = new Date();
        if (sentiment) lead.sentiment = sentiment;
        if (leadStatusUpdatedTo) lead.status = leadStatusUpdatedTo;
        if (createdFollowUp) lead.nextFollowUpDate = createdFollowUp.scheduledAt;

        lead.timeline.push({
          action: 'CALL_DISPOSITION',
          description: `Call Outcome: ${outcome} — "${customerResponse}"${leadStatusUpdatedTo ? ` (Status → ${leadStatusUpdatedTo})` : ''}`,
          performedBy: req.user._id,
          performedByName: req.user.name,
        });

        const scoreInfo = computeLeadScore(lead);
        lead.aiScore = scoreInfo.aiScore;
        lead.aiPriority = scoreInfo.aiPriority;
        lead.aiReason = scoreInfo.aiReason;
        lead.aiNextAction = scoreInfo.aiNextAction;
        await lead.save();
      }
    }

    if (call.customerId) {
      const customer = await Customer.findById(call.customerId);
      if (customer) {
        if (sentiment) customer.sentiment = sentiment;
        if (leadStatusUpdatedTo === 'Converted') customer.status = 'converted';
        customer.internalNotes.push({
          text: `[Call Disposition - ${outcome}] ${customerResponse}${notes ? ` | ${notes}` : ''}`,
          sentiment: sentiment || 'Neutral',
          createdBy: req.user._id,
          createdByName: req.user.name,
        });
        await customer.save();
      }
    }

    await logAudit({
      actor: req.user,
      action: 'CALL_DISPOSITION',
      targetType: 'CallDisposition',
      targetId: disposition._id,
      branchId: call.branchId,
      description: `Submitted disposition (${outcome}) for call ${call.callSid} with ${call.customerName}`,
      req,
    });

    res.status(201).json({
      success: true,
      data: {
        disposition,
        followUp: createdFollowUp,
      },
      message: 'Call disposition saved to CRM.',
    });
  } catch (error) {
    next(error);
  }
};

exports.getDispositions = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role !== 'super_admin') {
      filter.branchId = req.user.branchId?._id || req.user.branchId;
    }
    if (req.user.role === 'employee') {
      filter.employeeId = req.user._id;
    }

    const dispositions = await CallDisposition.find(filter)
      .populate('callId')
      .populate('leadId', 'leadId customerName status')
      .populate('employeeId', 'name')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({ success: true, data: dispositions });
  } catch (error) {
    next(error);
  }
};
