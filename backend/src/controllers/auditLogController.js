const AuditLog = require('../models/AuditLog');

exports.getAuditLogs = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role !== 'super_admin') {
      filter.branchId = req.user.branchId?._id || req.user.branchId;
    } else if (req.query.branchId && req.query.branchId !== 'all') {
      filter.branchId = req.query.branchId;
    }

    if (req.query.action && req.query.action !== 'all') {
      filter.action = req.query.action;
    }

    const logs = await AuditLog.find(filter)
      .populate('branchId', 'name code')
      .sort({ createdAt: -1 })
      .limit(150)
      .lean();

    res.json({ success: true, data: logs });
  } catch (error) {
    next(error);
  }
};
