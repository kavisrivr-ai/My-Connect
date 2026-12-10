const jwt = require('jsonwebtoken');
const config = require('../config/env');
const Call = require('../models/Call');
const { logAudit } = require('../utils/auditLogger');

const ensureRecordingPermission = (user) => {
  if (user.role === 'super_admin' || user.role === 'branch_admin') return true;
  if (user.role === 'team_leader' && user.permissions?.canAccessRecordings) return true;
  return false;
};

exports.getRecordings = async (req, res, next) => {
  try {
    if (!ensureRecordingPermission(req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Employees and unauthorized roles cannot access call recordings.',
      });
    }

    const filter = {
      'recording.available': true,
    };

    if (req.user.role !== 'super_admin') {
      filter.branchId = req.user.branchId?._id || req.user.branchId;
    } else if (req.query.branchId && req.query.branchId !== 'all') {
      filter.branchId = req.query.branchId;
    }

    if (req.query.search) {
      const regex = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [{ customerName: regex }, { customerPhone: regex }, { callSid: regex }];
    }

    const calls = await Call.find(filter)
      .populate('employeeId', 'name email')
      .populate('branchId', 'name code')
      .populate('leadId', 'leadId customerName')
      .populate('dispositionId', 'outcome sentiment')
      .sort({ startedAt: -1 })
      .limit(100)
      .lean();

    res.json({ success: true, data: calls });
  } catch (error) {
    next(error);
  }
};

exports.getRecordingAccessUrl = async (req, res, next) => {
  try {
    if (!ensureRecordingPermission(req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to call recordings.',
      });
    }

    const call = await Call.findById(req.params.id).populate('branchId', 'name code');
    if (!call || !call.recording?.available) {
      return res.status(404).json({ success: false, message: 'Recording not found.' });
    }

    if (
      req.user.role !== 'super_admin' &&
      String(call.branchId?._id || call.branchId) !==
        String(req.user.branchId?._id || req.user.branchId)
    ) {
      return res.status(403).json({
        success: false,
        message: 'Branch isolation enforced: cannot access recording from another branch.',
      });
    }

    // Generate short-lived 5-minute signed token
    const accessToken = jwt.sign(
      {
        callId: call._id,
        userId: req.user._id,
        branchId: call.branchId?._id || call.branchId,
      },
      config.recordingTokenSecret,
      { expiresIn: '5m' }
    );

    await logAudit({
      actor: req.user,
      action: 'RECORDING_ACCESSED',
      targetType: 'Call',
      targetId: call._id,
      branchId: call.branchId?._id || call.branchId,
      description: `${req.user.name} (${req.user.role}) generated short-lived recording access URL for ${call.callSid}`,
      req,
    });

    res.json({
      success: true,
      data: {
        callId: call._id,
        callSid: call.callSid,
        isDemo: call.recording.isDemo,
        expiresInSeconds: 300,
        accessToken,
        accessEndpoint: `/api/recordings/stream/${accessToken}`,
        simulatedTranscript: call.recording.simulatedTranscript,
        durationSeconds: call.recording.durationSeconds,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.streamRecordingByToken = async (req, res, next) => {
  try {
    const { token } = req.params;
    const decoded = jwt.verify(token, config.recordingTokenSecret);

    const call = await Call.findById(decoded.callId)
      .populate('employeeId', 'name')
      .populate('branchId', 'name code')
      .lean();

    if (!call) {
      return res.status(404).json({ success: false, message: 'Recording not found.' });
    }

    res.json({
      success: true,
      data: {
        callSid: call.callSid,
        isDemo: call.recording?.isDemo ?? true,
        notice: call.recording?.isDemo
          ? 'DEMO RECORDING METADATA: Simulated call metadata only. Live provider audio requires Exotel/Plivo credentials.'
          : 'Verified provider recording metadata',
        storageKey: call.recording?.storageKey,
        durationSeconds: call.recording?.durationSeconds || call.durationSeconds,
        customerName: call.customerName,
        customerPhone: call.customerPhone,
        agentName: call.employeeId?.name,
        branchName: call.branchId?.name,
        simulatedTranscript: call.recording?.simulatedTranscript,
      },
    });
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Short-lived recording access URL expired or invalid.' });
  }
};
