const User = require('../models/User');
const { logAudit } = require('../utils/auditLogger');

exports.getUsers = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role !== 'super_admin') {
      filter.branchId = req.user.branchId?._id || req.user.branchId;
    } else if (req.query.branchId && req.query.branchId !== 'all') {
      filter.branchId = req.query.branchId;
    }

    if (req.query.role) {
      filter.role = req.query.role;
    }

    const users = await User.find(filter)
      .populate('branchId', 'name code')
      .populate('teamId', 'name code')
      .populate('employeeProfileId', 'employeeId extension availabilityStatus accountStatus')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: users });
  } catch (error) {
    next(error);
  }
};

exports.updatePermissions = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { permissions, role } = req.body;

    const target = await User.findById(id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // Enforce business rule: Employees cannot be granted call recording access
    const effectiveRole = role || target.role;
    const sanitizedPermissions = {
      canAccessRecordings:
        effectiveRole === 'employee'
          ? false
          : permissions?.canAccessRecordings ?? target.permissions?.canAccessRecordings ?? false,
      canExportReports: permissions?.canExportReports ?? target.permissions?.canExportReports ?? true,
      canBulkAssignLeads:
        effectiveRole === 'employee'
          ? false
          : permissions?.canBulkAssignLeads ?? target.permissions?.canBulkAssignLeads ?? false,
    };

    if (role && ['super_admin', 'branch_admin', 'team_leader', 'employee'].includes(role)) {
      target.role = role;
    }
    target.permissions = sanitizedPermissions;
    await target.save();

    await logAudit({
      actor: req.user,
      action: 'PERMISSION_CHANGED',
      targetType: 'User',
      targetId: target._id,
      branchId: target.branchId,
      description: `Updated permissions for ${target.name} (${target.role})`,
      metadata: { permissions: sanitizedPermissions, role: target.role },
      req,
    });

    res.json({ success: true, data: target, message: 'Permissions updated successfully.' });
  } catch (error) {
    next(error);
  }
};
