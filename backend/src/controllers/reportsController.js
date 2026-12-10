const Branch = require('../models/Branch');
const Employee = require('../models/Employee');
const Lead = require('../models/Lead');
const Call = require('../models/Call');
const FollowUp = require('../models/FollowUp');

exports.getReports = async (req, res, next) => {
  try {
    const { startDate, endDate, branchId, employeeId } = req.query;

    const callFilter = {};
    const leadFilter = {};
    const followUpFilter = {};
    const branchFilter = {};
    const empFilter = {};

    if (req.user.role !== 'super_admin') {
      const userBranch = req.user.branchId?._id || req.user.branchId;
      callFilter.branchId = userBranch;
      leadFilter.branchId = userBranch;
      followUpFilter.branchId = userBranch;
      branchFilter._id = userBranch;
      empFilter.branchId = userBranch;

      if (req.user.role === 'employee') {
        callFilter.employeeId = req.user._id;
        leadFilter.assignedEmployeeId = req.user._id;
        followUpFilter.employeeId = req.user._id;
        empFilter.userId = req.user._id;
      }
    } else if (branchId && branchId !== 'all') {
      callFilter.branchId = branchId;
      leadFilter.branchId = branchId;
      followUpFilter.branchId = branchId;
      branchFilter._id = branchId;
      empFilter.branchId = branchId;
    }

    if (employeeId && employeeId !== 'all') {
      callFilter.employeeId = employeeId;
      leadFilter.assignedEmployeeId = employeeId;
      followUpFilter.employeeId = employeeId;
    }

    if (startDate || endDate) {
      const dateQuery = {};
      if (startDate) dateQuery.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        dateQuery.$lte = end;
      }
      callFilter.startedAt = dateQuery;
      leadFilter.createdAt = dateQuery;
      followUpFilter.scheduledAt = dateQuery;
    }

    const [calls, leads, followUps, branches, employees] = await Promise.all([
      Call.find(callFilter)
        .populate('employeeId', 'name')
        .populate('branchId', 'name code')
        .sort({ startedAt: -1 })
        .lean(),
      Lead.find(leadFilter)
        .populate('assignedEmployeeId', 'name')
        .populate('branchId', 'name code')
        .lean(),
      FollowUp.find(followUpFilter)
        .populate('employeeId', 'name')
        .populate('branchId', 'name code')
        .lean(),
      Branch.find(branchFilter).lean(),
      Employee.find(empFilter).populate('branchId', 'name code').lean(),
    ]);

    const incomingCalls = calls.filter((c) => c.direction === 'incoming').length;
    const outgoingCalls = calls.filter((c) => c.direction === 'outgoing').length;
    const answeredCalls = calls.filter((c) => c.status === 'completed').length;
    const missedCalls = calls.filter((c) => c.status === 'missed').length;
    const failedCalls = calls.filter((c) => c.status === 'failed' || c.status === 'busy').length;

    const totalDuration = calls.reduce((sum, c) => sum + (c.durationSeconds || 0), 0);
    const avgCallDuration = answeredCalls > 0 ? Math.round(totalDuration / answeredCalls) : 0;

    const convertedLeads = leads.filter((l) => l.status === 'Converted').length;
    const conversionRate = leads.length > 0 ? Number(((convertedLeads / leads.length) * 100).toFixed(1)) : 0;

    const completedFollowUps = followUps.filter((f) => f.status === 'completed').length;
    const overdueFollowUps = followUps.filter((f) => f.status === 'overdue').length;

    const branchBreakdown = branches.map((b) => {
      const bCalls = calls.filter((c) => String(c.branchId?._id || c.branchId) === String(b._id));
      const bLeads = leads.filter((l) => String(l.branchId?._id || l.branchId) === String(b._id));
      const bConverted = bLeads.filter((l) => l.status === 'Converted').length;
      const bAnswered = bCalls.filter((c) => c.status === 'completed').length;
      const bMissed = bCalls.filter((c) => c.status === 'missed').length;
      return {
        branchId: b._id,
        branchName: b.name,
        branchCode: b.code,
        totalCalls: bCalls.length,
        answeredCalls: bAnswered,
        missedCalls: bMissed,
        totalLeads: bLeads.length,
        convertedLeads: bConverted,
        conversionRate: bLeads.length > 0 ? Number(((bConverted / bLeads.length) * 100).toFixed(1)) : 0,
      };
    });

    const employeeBreakdown = employees.map((emp) => {
      const eCalls = calls.filter((c) => String(c.employeeId?._id || c.employeeId) === String(emp.userId));
      const eLeads = leads.filter(
        (l) => String(l.assignedEmployeeId?._id || l.assignedEmployeeId) === String(emp.userId)
      );
      const eConverted = eLeads.filter((l) => l.status === 'Converted').length;
      const eDuration = eCalls.reduce((s, c) => s + (c.durationSeconds || 0), 0);
      const eAnswered = eCalls.filter((c) => c.status === 'completed').length;
      return {
        employeeId: emp.employeeId,
        userId: emp.userId,
        fullName: emp.fullName,
        extension: emp.extension,
        branchName: emp.branchId?.name || 'HQ',
        totalCalls: eCalls.length,
        answeredCalls: eAnswered,
        missedCalls: eCalls.filter((c) => c.status === 'missed').length,
        avgDuration: eAnswered > 0 ? Math.round(eDuration / eAnswered) : 0,
        totalLeads: eLeads.length,
        convertedLeads: eConverted,
        conversionRate: eLeads.length > 0 ? Number(((eConverted / eLeads.length) * 100).toFixed(1)) : 0,
      };
    });

    res.json({
      success: true,
      data: {
        summary: {
          totalCalls: calls.length,
          incomingCalls,
          outgoingCalls,
          answeredCalls,
          missedCalls,
          failedCalls,
          avgCallDuration,
          totalLeads: leads.length,
          convertedLeads,
          conversionRate,
          totalFollowUps: followUps.length,
          completedFollowUps,
          overdueFollowUps,
        },
        branchBreakdown,
        employeeBreakdown,
        recentCalls: calls.slice(0, 50),
      },
    });
  } catch (error) {
    next(error);
  }
};
