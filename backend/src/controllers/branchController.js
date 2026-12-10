const Branch = require('../models/Branch');
const Employee = require('../models/Employee');
const Lead = require('../models/Lead');
const Call = require('../models/Call');
const User = require('../models/User');
const Team = require('../models/Team');
const { logAudit } = require('../utils/auditLogger');

exports.getBranches = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role !== 'super_admin') {
      filter._id = req.user.branchId?._id || req.user.branchId;
    }

    if (req.query.status) {
      filter.status = req.query.status;
    }

    const branches = await Branch.find(filter).sort({ createdAt: -1 }).lean();

    const enriched = await Promise.all(
      branches.map(async (b) => {
        const [employeeCount, leadCount, convertedCount, callCount, teamCount] = await Promise.all([
          Employee.countDocuments({ branchId: b._id, accountStatus: 'active' }),
          Lead.countDocuments({ branchId: b._id }),
          Lead.countDocuments({ branchId: b._id, status: 'Converted' }),
          Call.countDocuments({ branchId: b._id }),
          Team.countDocuments({ branchId: b._id }),
        ]);

        const conversionRate = leadCount > 0 ? Number(((convertedCount / leadCount) * 100).toFixed(1)) : 0;

        return {
          ...b,
          employeeCount,
          leadCount,
          convertedCount,
          callCount,
          teamCount,
          conversionRate,
        };
      })
    );

    res.json({ success: true, data: enriched });
  } catch (error) {
    next(error);
  }
};

exports.getBranchById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (
      req.user.role !== 'super_admin' &&
      String(req.user.branchId?._id || req.user.branchId) !== String(id)
    ) {
      return res.status(403).json({
        success: false,
        message: 'Branch isolation enforced: you can only view your assigned branch.',
      });
    }

    const branch = await Branch.findById(id).populate('managerId', 'name email phone').lean();
    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found.' });
    }

    const [employees, teams, totalLeads, convertedLeads, totalCalls, answeredCalls, missedCalls, recentLeads] =
      await Promise.all([
        Employee.find({ branchId: id }).populate('teamId', 'name code').sort({ createdAt: -1 }).lean(),
        Team.find({ branchId: id }).populate('teamLeaderId', 'name email').lean(),
        Lead.countDocuments({ branchId: id }),
        Lead.countDocuments({ branchId: id, status: 'Converted' }),
        Call.countDocuments({ branchId: id }),
        Call.countDocuments({ branchId: id, status: 'completed' }),
        Call.countDocuments({ branchId: id, status: 'missed' }),
        Lead.find({ branchId: id })
          .populate('assignedEmployeeId', 'name')
          .sort({ createdAt: -1 })
          .limit(8)
          .lean(),
      ]);

    const conversionRate = totalLeads > 0 ? Number(((convertedLeads / totalLeads) * 100).toFixed(1)) : 0;

    res.json({
      success: true,
      data: {
        ...branch,
        metrics: {
          employeeCount: employees.length,
          teamCount: teams.length,
          totalLeads,
          convertedLeads,
          conversionRate,
          totalCalls,
          answeredCalls,
          missedCalls,
        },
        employees,
        teams,
        recentLeads,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.createBranch = async (req, res, next) => {
  try {
    const { name, code, location, managerName, phone, email, status, monthlyLeadTarget, monthlyConversionTarget } =
      req.body;

    if (!name || !code || !location?.city) {
      return res.status(400).json({
        success: false,
        message: 'Branch name, code, and city are required.',
      });
    }

    const branch = await Branch.create({
      name,
      code: code.toUpperCase(),
      location,
      managerName: managerName || 'Pending Assignment',
      phone,
      email,
      status: status || 'active',
      monthlyLeadTarget: monthlyLeadTarget || 150,
      monthlyConversionTarget: monthlyConversionTarget || 25,
    });

    await logAudit({
      actor: req.user,
      action: 'BRANCH_CREATED',
      targetType: 'Branch',
      targetId: branch._id,
      branchId: branch._id,
      description: `Created branch ${branch.name} (${branch.code}) in ${branch.location.city}`,
      req,
    });

    res.status(201).json({ success: true, data: branch, message: 'Branch created successfully.' });
  } catch (error) {
    next(error);
  }
};

exports.updateBranch = async (req, res, next) => {
  try {
    const { id } = req.params;
    const branch = await Branch.findByIdAndUpdate(id, req.body, {
      new: true,
      runValidators: true,
    });

    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found.' });
    }

    await logAudit({
      actor: req.user,
      action: 'BRANCH_UPDATED',
      targetType: 'Branch',
      targetId: branch._id,
      branchId: branch._id,
      description: `Updated branch ${branch.name} (${branch.code})`,
      req,
    });

    res.json({ success: true, data: branch, message: 'Branch updated successfully.' });
  } catch (error) {
    next(error);
  }
};

exports.deleteBranch = async (req, res, next) => {
  try {
    const { id } = req.params;
    const branch = await Branch.findById(id);
    if (!branch) {
      return res.status(404).json({ success: false, message: 'Branch not found.' });
    }

    const activeEmployees = await Employee.countDocuments({ branchId: id });
    if (activeEmployees > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete branch with ${activeEmployees} assigned employees. Reassign or deactivate them first.`,
      });
    }

    await Branch.findByIdAndDelete(id);

    await logAudit({
      actor: req.user,
      action: 'BRANCH_DELETED',
      targetType: 'Branch',
      targetId: id,
      description: `Deleted branch ${branch.name} (${branch.code})`,
      req,
    });

    res.json({ success: true, message: 'Branch deleted successfully.' });
  } catch (error) {
    next(error);
  }
};
