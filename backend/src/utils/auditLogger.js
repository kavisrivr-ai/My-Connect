const AuditLog = require('../models/AuditLog');

const logAudit = async ({
  actor,
  action,
  targetType = '',
  targetId = '',
  description,
  branchId = null,
  metadata = {},
  req = null,
}) => {
  try {
    const resolvedBranchId =
      branchId ||
      (actor?.branchId?._id ? actor.branchId._id : actor?.branchId) ||
      null;

    await AuditLog.create({
      actorId: actor?._id || null,
      actorName: actor?.name || 'System',
      actorRole: actor?.role || 'system',
      branchId: resolvedBranchId,
      action,
      targetType,
      targetId: targetId ? String(targetId) : '',
      description,
      metadata,
      ipAddress: req ? req.ip || req.headers['x-forwarded-for'] || '' : '',
    });
  } catch (err) {
    console.error('[MY CONNECT AuditLog Error]', err.message);
  }
};

module.exports = { logAudit };
