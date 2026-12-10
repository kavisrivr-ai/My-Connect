const Call = require('../models/Call');
const Lead = require('../models/Lead');
const Customer = require('../models/Customer');
const Employee = require('../models/Employee');
const { getOrCreateTelephonyConfig, initiateProviderCall } = require('../services/telephonyService');
const { emitToUser, emitToBranch } = require('../services/socketService');
const { createNotification } = require('../services/notificationService');
const { logAudit } = require('../utils/auditLogger');

const buildCallScope = (user, requestedBranchId) => {
  const filter = {};
  if (user.role === 'super_admin') {
    if (requestedBranchId && requestedBranchId !== 'all') {
      filter.branchId = requestedBranchId;
    }
    return filter;
  }
  filter.branchId = user.branchId?._id || user.branchId;
  if (user.role === 'team_leader' && user.teamId) {
    filter.teamId = user.teamId._id || user.teamId;
  } else if (user.role === 'employee') {
    filter.employeeId = user._id;
  }
  return filter;
};

exports.getCalls = async (req, res, next) => {
  try {
    const filter = buildCallScope(req.user, req.query.branchId);
    if (req.query.direction && req.query.direction !== 'all') filter.direction = req.query.direction;
    if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
    if (req.query.employeeId) filter.employeeId = req.query.employeeId;
    if (req.query.search) {
      const regex = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ customerName: regex }, { customerPhone: regex }, { callSid: regex }];
    }

    const calls = await Call.find(filter)
      .populate('employeeId', 'name email')
      .populate('branchId', 'name code')
      .populate('leadId', 'leadId status customerName')
      .populate('customerId', 'customerCode name')
      .populate('dispositionId')
      .sort({ startedAt: -1 })
      .limit(200)
      .lean();

    res.json({ success: true, data: calls });
  } catch (error) {
    next(error);
  }
};

exports.getPendingDispositions = async (req, res, next) => {
  try {
    const calls = await Call.find({
      employeeId: req.user._id,
      dispositionRequired: true,
      dispositionCompleted: false,
      status: { $in: ['completed', 'missed', 'busy', 'failed'] },
    })
      .populate('leadId', 'leadId customerName phone status')
      .populate('customerId', 'customerCode name phone')
      .sort({ endedAt: -1 })
      .lean();

    res.json({ success: true, data: calls });
  } catch (error) {
    next(error);
  }
};

exports.initiateCall = async (req, res, next) => {
  try {
    const { customerPhone, customerName, leadId, customerId, direction = 'outgoing' } = req.body;
    if (!customerPhone) {
      return res.status(400).json({ success: false, message: 'Customer phone number is required.' });
    }

    const configDoc = await getOrCreateTelephonyConfig();
    const centralNumber =
      direction === 'incoming' ? configDoc.centralIncomingNumber : configDoc.centralOutgoingNumber;

    const branchId = req.user.branchId?._id || req.user.branchId;
    if (!branchId) {
      return res.status(400).json({
        success: false,
        message: 'A branch assignment is required to place calls through the central telephony line.',
      });
    }

    let resolvedLead = leadId ? await Lead.findById(leadId) : null;
    let resolvedCustomer = customerId
      ? await Customer.findById(customerId)
      : await Customer.findOne({ phone: customerPhone.trim() });

    if (!resolvedCustomer && resolvedLead?.customerId) {
      resolvedCustomer = await Customer.findById(resolvedLead.customerId);
    }

    const empProfile = await Employee.findOne({ userId: req.user._id });
    const employeeExtension = empProfile?.extension || '1000';

    const providerResult = await initiateProviderCall({
      provider: configDoc.provider,
      direction,
      centralNumber,
      customerPhone: customerPhone.trim(),
      employeeExtension,
    });

    const call = await Call.create({
      callSid: providerResult.callSid,
      direction,
      centralNumber,
      customerPhone: customerPhone.trim(),
      customerName: customerName || resolvedLead?.customerName || resolvedCustomer?.name || 'Customer',
      customerId: resolvedCustomer?._id || null,
      leadId: resolvedLead?._id || null,
      employeeId: req.user._id,
      employeeExtension,
      branchId,
      teamId: req.user.teamId?._id || req.user.teamId || null,
      provider: providerResult.provider,
      isDemoCall: providerResult.isDemoCall,
      status: 'ringing',
      startedAt: new Date(),
      dispositionRequired: true,
      dispositionCompleted: false,
      recording: {
        available: false,
        isDemo: providerResult.isDemoCall,
        status: configDoc.recordingEnabled ? 'requested' : 'none',
        requestedAt: configDoc.recordingEnabled ? new Date() : null,
      },
    });

    if (empProfile) {
      empProfile.availabilityStatus = 'on_call';
      await empProfile.save();
      emitToBranch(String(branchId), 'employee:availability', {
        userId: req.user._id,
        employeeId: empProfile._id,
        availabilityStatus: 'on_call',
        fullName: req.user.name,
      });
    }

    const populated = await Call.findById(call._id)
      .populate('leadId', 'leadId customerName status')
      .populate('customerId', 'customerCode name')
      .populate('branchId', 'name code');

    emitToUser(String(req.user._id), 'call:status', populated);

    await logAudit({
      actor: req.user,
      action: 'CALL_INITIATED',
      targetType: 'Call',
      targetId: call._id,
      branchId,
      description: `${direction.toUpperCase()} call initiated to ${call.customerPhone} via ${providerResult.provider.toUpperCase()} (${centralNumber})`,
      req,
    });

    res.status(201).json({
      success: true,
      data: populated,
      adapterNote: providerResult.adapterNote,
    });
  } catch (error) {
    next(error);
  }
};

exports.simulateIncomingCall = async (req, res, next) => {
  try {
    const configDoc = await getOrCreateTelephonyConfig();
    const branchId = req.user.branchId?._id || req.user.branchId;
    if (!branchId) {
      return res.status(400).json({ success: false, message: 'Branch required for call simulation.' });
    }

    // Pick a random lead from branch or use provided customer details
    const sampleLead = await Lead.findOne({ branchId }).sort({ updatedAt: -1 });
    const phone = req.body.customerPhone || sampleLead?.phone || '+919820112233';
    const name = req.body.customerName || sampleLead?.customerName || 'Aarav Mehta (Demo Caller)';

    const empProfile = await Employee.findOne({ userId: req.user._id });
    const employeeExtension = empProfile?.extension || '1001';

    const providerResult = await initiateProviderCall({
      provider: configDoc.provider,
      direction: 'incoming',
      centralNumber: configDoc.centralIncomingNumber,
      customerPhone: phone,
      employeeExtension,
    });

    const call = await Call.create({
      callSid: providerResult.callSid,
      direction: 'incoming',
      centralNumber: configDoc.centralIncomingNumber,
      customerPhone: phone,
      customerName: name,
      customerId: sampleLead?.customerId || null,
      leadId: sampleLead?._id || null,
      employeeId: req.user._id,
      employeeExtension,
      branchId,
      teamId: req.user.teamId?._id || req.user.teamId || null,
      provider: providerResult.provider,
      isDemoCall: true,
      status: 'ringing',
      startedAt: new Date(),
      dispositionRequired: true,
      dispositionCompleted: false,
      recording: {
        available: false,
        isDemo: true,
        status: configDoc.recordingEnabled ? 'requested' : 'none',
        requestedAt: configDoc.recordingEnabled ? new Date() : null,
      },
    });

    const populated = await Call.findById(call._id)
      .populate('leadId', 'leadId customerName status')
      .populate('customerId', 'customerCode name')
      .populate('branchId', 'name code');

    emitToUser(String(req.user._id), 'call:incoming', populated);

    await createNotification({
      recipientId: req.user._id,
      branchId,
      type: 'incoming_call',
      title: 'Incoming Demo Call',
      message: `Incoming call from ${name} (${phone}) on central line ${configDoc.centralIncomingNumber}`,
      link: '/call-center',
      metadata: { callId: call._id },
    });

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};

exports.updateCallStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, durationSeconds } = req.body;
    const call = await Call.findById(id);

    if (!call) {
      return res.status(404).json({ success: false, message: 'Call record not found.' });
    }

    const allowedStatuses = ['ringing', 'connected', 'busy', 'completed', 'missed', 'failed'];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid call status.' });
    }

    call.status = status;
    if (status === 'connected' && !call.answeredAt) {
      call.answeredAt = new Date();
    }

    const terminalStatuses = ['completed', 'busy', 'missed', 'failed'];
    if (terminalStatuses.includes(status)) {
      call.endedAt = new Date();
      if (typeof durationSeconds === 'number') {
        call.durationSeconds = durationSeconds;
      } else if (call.answeredAt) {
        call.durationSeconds = Math.max(
          1,
          Math.floor((call.endedAt.getTime() - call.answeredAt.getTime()) / 1000)
        );
      } else {
        call.durationSeconds = 0;
      }

      if (status === 'completed' && call.durationSeconds > 0) {
        call.recording = {
          available: true,
          isDemo: call.isDemoCall,
          storageKey: `demo-recordings/${call.branchId}/${call.callSid}.meta.json`,
          durationSeconds: call.durationSeconds,
          status: call.isDemoCall ? 'ready_demo' : 'ready',
          requestedAt: call.recording?.requestedAt || call.startedAt,
          simulatedTranscript: `[DEMO RECORDING METADATA] Call ${call.callSid} between Ext ${call.employeeExtension} and ${call.customerName} (${call.customerPhone}). Duration: ${call.durationSeconds}s. Note: No live audio file is fabricated in Demo Mode.`,
        };
      } else {
        call.recording = {
          ...call.recording,
          available: false,
          status: 'unavailable',
        };
      }

      // Restore employee availability
      const empProfile = await Employee.findOne({ userId: call.employeeId });
      if (empProfile) {
        empProfile.availabilityStatus = 'available';
        await empProfile.save();
        emitToBranch(String(call.branchId), 'employee:availability', {
          userId: call.employeeId,
          employeeId: empProfile._id,
          availabilityStatus: 'available',
        });
      }

      if (status === 'missed') {
        await createNotification({
          recipientId: call.employeeId,
          branchId: call.branchId,
          type: 'missed_call',
          title: 'Missed Call Alert',
          message: `Missed ${call.direction} call with ${call.customerName} (${call.customerPhone})`,
          link: '/call-history',
        });
      }
    }

    await call.save();

    const populated = await Call.findById(call._id)
      .populate('leadId', 'leadId customerName status')
      .populate('customerId', 'customerCode name')
      .populate('branchId', 'name code')
      .populate('dispositionId');

    emitToUser(String(call.employeeId), 'call:status', populated);

    res.json({ success: true, data: populated });
  } catch (error) {
    next(error);
  }
};
