const FollowUp = require('../models/FollowUp');
const Lead = require('../models/Lead');
const { createNotification } = require('../services/notificationService');
const { logAudit } = require('../utils/auditLogger');

const syncOverdueStatuses = async (filter) => {
  const now = new Date();
  await FollowUp.updateMany(
    {
      ...filter,
      status: { $in: ['pending', 'rescheduled'] },
      scheduledAt: { $lt: now },
    },
    { $set: { status: 'overdue' } }
  );
};

exports.getFollowUps = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'super_admin') {
      if (req.query.branchId && req.query.branchId !== 'all') {
        filter.branchId = req.query.branchId;
      }
    } else {
      filter.branchId = req.user.branchId?._id || req.user.branchId;
      if (req.user.role === 'team_leader' && req.user.teamId) {
        filter.teamId = req.user.teamId._id || req.user.teamId;
      } else if (req.user.role === 'employee') {
        filter.employeeId = req.user._id;
      }
    }

    await syncOverdueStatuses(filter);

    if (req.query.status && req.query.status !== 'all') {
      filter.status = req.query.status;
    }
    if (req.query.priority && req.query.priority !== 'all') {
      filter.priority = req.query.priority;
    }

    const followUps = await FollowUp.find(filter)
      .populate('leadId', 'leadId customerName phone status company')
      .populate('customerId', 'customerCode name phone')
      .populate('employeeId', 'name email')
      .populate('branchId', 'name code')
      .sort({ scheduledAt: 1 })
      .lean();

    res.json({ success: true, data: followUps });
  } catch (error) {
    next(error);
  }
};

exports.createFollowUp = async (req, res, next) => {
  try {
    const { title, leadId, customerId, scheduledAt, priority, notes, employeeId } = req.body;
    if (!title || !scheduledAt) {
      return res.status(400).json({ success: false, message: 'Title and scheduled date/time are required.' });
    }

    const branchId = req.user.branchId?._id || req.user.branchId;
    let resolvedBranchId = branchId;
    if (leadId) {
      const lead = await Lead.findById(leadId);
      if (lead) {
        resolvedBranchId = lead.branchId;
        lead.nextFollowUpDate = new Date(scheduledAt);
        lead.timeline.push({
          action: 'FOLLOWUP_SCHEDULED',
          description: `Follow-up scheduled: ${title}`,
          performedBy: req.user._id,
          performedByName: req.user.name,
        });
        await lead.save();
      }
    }

    const targetEmpId =
      req.user.role === 'employee' ? req.user._id : employeeId || req.user._id;

    const scheduledDate = new Date(scheduledAt);
    const followUp = await FollowUp.create({
      title: title.trim(),
      leadId: leadId || null,
      customerId: customerId || null,
      employeeId: targetEmpId,
      branchId: resolvedBranchId || req.body.branchId,
      teamId: req.user.teamId?._id || req.user.teamId || null,
      scheduledAt: scheduledDate,
      priority: priority || 'Medium',
      status: scheduledDate < new Date() ? 'overdue' : 'pending',
      notes: notes || '',
    });

    await createNotification({
      recipientId: targetEmpId,
      branchId: followUp.branchId,
      type: 'upcoming_followup',
      title: 'Follow-up Created',
      message: `${followUp.title} scheduled for ${scheduledDate.toLocaleString()}`,
      link: '/follow-ups',
    });

    await logAudit({
      actor: req.user,
      action: 'FOLLOWUP_CREATED',
      targetType: 'FollowUp',
      targetId: followUp._id,
      branchId: followUp.branchId,
      description: `Created follow-up "${followUp.title}"`,
      req,
    });

    const populated = await FollowUp.findById(followUp._id)
      .populate('leadId', 'leadId customerName phone status')
      .populate('employeeId', 'name')
      .populate('branchId', 'name code');

    res.status(201).json({ success: true, data: populated, message: 'Follow-up scheduled successfully.' });
  } catch (error) {
    next(error);
  }
};

exports.updateFollowUp = async (req, res, next) => {
  try {
    const followUp = await FollowUp.findById(req.params.id);
    if (!followUp) {
      return res.status(404).json({ success: false, message: 'Follow-up not found.' });
    }

    if (
      req.user.role !== 'super_admin' &&
      String(followUp.branchId) !== String(req.user.branchId?._id || req.user.branchId)
    ) {
      return res.status(403).json({ success: false, message: 'Branch isolation enforced.' });
    }

    const { title, scheduledAt, priority, status, notes } = req.body;
    if (title) followUp.title = title;
    if (priority) followUp.priority = priority;
    if (notes !== undefined) followUp.notes = notes;
    if (scheduledAt) {
      followUp.scheduledAt = new Date(scheduledAt);
      if (!status || status === 'rescheduled') {
        followUp.status = followUp.scheduledAt < new Date() ? 'overdue' : 'rescheduled';
      }
    }
    if (status) {
      followUp.status = status;
      if (status === 'completed') {
        followUp.completedAt = new Date();
      }
    }

    await followUp.save();

    const populated = await FollowUp.findById(followUp._id)
      .populate('leadId', 'leadId customerName phone status')
      .populate('employeeId', 'name')
      .populate('branchId', 'name code');

    res.json({ success: true, data: populated, message: 'Follow-up updated.' });
  } catch (error) {
    next(error);
  }
};
