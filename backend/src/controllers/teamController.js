const Team = require('../models/Team');
const Employee = require('../models/Employee');
const Lead = require('../models/Lead');
const { logAudit } = require('../utils/auditLogger');

exports.getTeams = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role !== 'super_admin') {
      filter.branchId = req.user.branchId?._id || req.user.branchId;
    } else if (req.query.branchId && req.query.branchId !== 'all') {
      filter.branchId = req.query.branchId;
    }

    if (req.user.role === 'team_leader' && req.user.teamId) {
      filter._id = req.user.teamId._id || req.user.teamId;
    }

    const teams = await Team.find(filter)
      .populate('branchId', 'name code')
      .populate('teamLeaderId', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    const enriched = await Promise.all(
      teams.map(async (t) => {
        const [memberCount, leadCount, convertedCount] = await Promise.all([
          Employee.countDocuments({ teamId: t._id }),
          Lead.countDocuments({ teamId: t._id }),
          Lead.countDocuments({ teamId: t._id, status: 'Converted' }),
        ]);
        return {
          ...t,
          memberCount,
          leadCount,
          convertedCount,
        };
      })
    );

    res.json({ success: true, data: enriched });
  } catch (error) {
    next(error);
  }
};

exports.createTeam = async (req, res, next) => {
  try {
    const { name, code, branchId, teamLeaderId, description, status } = req.body;
    const resolvedBranchId =
      req.user.role === 'super_admin' ? branchId : req.user.branchId?._id || req.user.branchId;

    if (!name || !code || !resolvedBranchId) {
      return res.status(400).json({ success: false, message: 'Team name, code, and branch are required.' });
    }

    const team = await Team.create({
      name,
      code: code.toUpperCase(),
      branchId: resolvedBranchId,
      teamLeaderId: teamLeaderId || null,
      description: description || '',
      status: status || 'active',
    });

    await logAudit({
      actor: req.user,
      action: 'TEAM_CREATED',
      targetType: 'Team',
      targetId: team._id,
      branchId: resolvedBranchId,
      description: `Created team ${team.name} (${team.code})`,
      req,
    });

    res.status(201).json({ success: true, data: team, message: 'Team created successfully.' });
  } catch (error) {
    next(error);
  }
};

exports.updateTeam = async (req, res, next) => {
  try {
    const { id } = req.params;
    const existing = await Team.findById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Team not found.' });
    }

    if (
      req.user.role !== 'super_admin' &&
      String(existing.branchId) !== String(req.user.branchId?._id || req.user.branchId)
    ) {
      return res.status(403).json({ success: false, message: 'Cannot modify team outside your branch.' });
    }

    const updated = await Team.findByIdAndUpdate(id, req.body, { new: true, runValidators: true });
    res.json({ success: true, data: updated, message: 'Team updated successfully.' });
  } catch (error) {
    next(error);
  }
};
