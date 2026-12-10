const Branch = require('../models/Branch');
const Employee = require('../models/Employee');
const Customer = require('../models/Customer');
const Lead = require('../models/Lead');
const Call = require('../models/Call');
const FollowUp = require('../models/FollowUp');
const AuditLog = require('../models/AuditLog');
const { buildScopeFilter } = require('../middleware/auth');

exports.getDashboardAnalytics = async (req, res, next) => {
  try {
    const requestedBranchId = req.query.branchId;
    const leadScope = buildScopeFilter(req.user, requestedBranchId);

    const branchScope = {};
    const callScope = {};
    const empScope = {};
    const fuScope = {};
    const customerScope = {};

    if (req.user.role === 'super_admin') {
      if (requestedBranchId && requestedBranchId !== 'all') {
        branchScope._id = requestedBranchId;
        callScope.branchId = requestedBranchId;
        empScope.branchId = requestedBranchId;
        fuScope.branchId = requestedBranchId;
        customerScope.branchId = requestedBranchId;
      }
    } else {
      const userBranchId = req.user.branchId?._id || req.user.branchId;
      branchScope._id = userBranchId;
      callScope.branchId = userBranchId;
      empScope.branchId = userBranchId;
      fuScope.branchId = userBranchId;
      customerScope.branchId = userBranchId;

      if (req.user.role === 'team_leader' && req.user.teamId) {
        const teamId = req.user.teamId._id || req.user.teamId;
        callScope.teamId = teamId;
        empScope.teamId = teamId;
        fuScope.teamId = teamId;
      } else if (req.user.role === 'employee') {
        callScope.employeeId = req.user._id;
        fuScope.employeeId = req.user._id;
        customerScope.assignedEmployeeId = req.user._id;
      }
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [
      totalBranches,
      totalEmployees,
      totalCustomers,
      totalLeads,
      convertedLeads,
      totalCallsToday,
      allCallsCount,
      answeredCalls,
      missedCalls,
      pendingFollowUps,
      overdueFollowUps,
      leadsByStatusRaw,
      allCalls,
      allBranches,
      allEmployees,
      recentActivities,
      missedCallAlerts,
      overdueFollowUpList,
    ] = await Promise.all([
      Branch.countDocuments(branchScope),
      Employee.countDocuments({ ...empScope, accountStatus: 'active' }),
      Customer.countDocuments(customerScope),
      Lead.countDocuments(leadScope),
      Lead.countDocuments({ ...leadScope, status: 'Converted' }),
      Call.countDocuments({ ...callScope, startedAt: { $gte: startOfToday } }),
      Call.countDocuments(callScope),
      Call.countDocuments({ ...callScope, status: 'completed' }),
      Call.countDocuments({ ...callScope, status: 'missed' }),
      FollowUp.countDocuments({ ...fuScope, status: { $in: ['pending', 'rescheduled', 'overdue'] } }),
      FollowUp.countDocuments({
        ...fuScope,
        status: { $in: ['pending', 'rescheduled', 'overdue'] },
        scheduledAt: { $lt: new Date() },
      }),
      Lead.aggregate([
        { $match: leadScope },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Call.find(callScope).sort({ startedAt: -1 }).limit(300).lean(),
      Branch.find(branchScope).lean(),
      Employee.find(empScope).populate('branchId', 'name code').lean(),
      AuditLog.find(
        req.user.role === 'super_admin' && (!requestedBranchId || requestedBranchId === 'all')
          ? {}
          : { branchId: callScope.branchId }
      )
        .sort({ createdAt: -1 })
        .limit(8)
        .lean(),
      Call.find({ ...callScope, status: 'missed' })
        .populate('employeeId', 'name')
        .sort({ startedAt: -1 })
        .limit(5)
        .lean(),
      FollowUp.find({
        ...fuScope,
        status: { $in: ['pending', 'rescheduled', 'overdue'] },
        scheduledAt: { $lt: new Date() },
      })
        .populate('leadId', 'leadId customerName phone')
        .populate('employeeId', 'name')
        .sort({ scheduledAt: 1 })
        .limit(5)
        .lean(),
    ]);

    const conversionRate = totalLeads > 0 ? Number(((convertedLeads / totalLeads) * 100).toFixed(1)) : 0;

    // Daily incoming vs outgoing + duration trends (last 7 days)
    const dailyMap = {};
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
      dailyMap[key] = { date: key, label, incoming: 0, outgoing: 0, totalDuration: 0, count: 0, avgDuration: 0 };
    }

    allCalls.forEach((c) => {
      const key = new Date(c.startedAt).toISOString().slice(0, 10);
      if (dailyMap[key]) {
        if (c.direction === 'incoming') dailyMap[key].incoming += 1;
        else dailyMap[key].outgoing += 1;
        dailyMap[key].totalDuration += c.durationSeconds || 0;
        dailyMap[key].count += 1;
      }
    });

    const dailyCallsChart = Object.values(dailyMap).map((d) => ({
      ...d,
      avgDuration: d.count > 0 ? Math.round(d.totalDuration / d.count) : 0,
    }));

    // Branch-wise performance comparison
    const branchPerformance = await Promise.all(
      allBranches.map(async (b) => {
        const [leads, converted, calls, answered] = await Promise.all([
          Lead.countDocuments({ branchId: b._id }),
          Lead.countDocuments({ branchId: b._id, status: 'Converted' }),
          Call.countDocuments({ branchId: b._id }),
          Call.countDocuments({ branchId: b._id, status: 'completed' }),
        ]);
        return {
          _id: b._id,
          name: b.name,
          code: b.code,
          city: b.location?.city || '',
          leads,
          converted,
          calls,
          answered,
          conversionRate: leads > 0 ? Number(((converted / leads) * 100).toFixed(1)) : 0,
        };
      })
    );

    branchPerformance.sort((a, b) => b.converted - a.converted || b.calls - a.calls);

    // Employee productivity & top performers
    const employeeProductivity = await Promise.all(
      allEmployees.map(async (emp) => {
        const [calls, answered, leads, converted] = await Promise.all([
          Call.countDocuments({ employeeId: emp.userId }),
          Call.countDocuments({ employeeId: emp.userId, status: 'completed' }),
          Lead.countDocuments({ assignedEmployeeId: emp.userId }),
          Lead.countDocuments({ assignedEmployeeId: emp.userId, status: 'Converted' }),
        ]);
        return {
          _id: emp._id,
          userId: emp.userId,
          fullName: emp.fullName,
          role: emp.role,
          extension: emp.extension,
          branchName: emp.branchId?.name || 'HQ',
          availabilityStatus: emp.availabilityStatus,
          calls,
          answered,
          leads,
          converted,
          conversionRate: leads > 0 ? Number(((converted / leads) * 100).toFixed(1)) : 0,
        };
      })
    );

    const topEmployees = [...employeeProductivity]
      .sort((a, b) => b.converted - a.converted || b.calls - a.calls)
      .slice(0, 6);

    // Monthly lead conversion (last 6 months)
    const monthlyLeads = await Lead.find(leadScope, 'createdAt status').lean();
    const monthlyMap = {};
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      monthlyMap[key] = { month: label, totalLeads: 0, converted: 0 };
    }
    monthlyLeads.forEach((l) => {
      const d = new Date(l.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (monthlyMap[key]) {
        monthlyMap[key].totalLeads += 1;
        if (l.status === 'Converted') monthlyMap[key].converted += 1;
      }
    });

    const leadStatusDistribution = leadsByStatusRaw.map((item) => ({
      name: item._id,
      value: item.count,
    }));

    res.json({
      success: true,
      data: {
        kpis: {
          totalBranches,
          totalEmployees,
          totalCustomers,
          totalLeads,
          convertedLeads,
          totalCallsToday: totalCallsToday || allCallsCount,
          callsTodayActual: totalCallsToday,
          totalCallsAllTime: allCallsCount,
          answeredCalls,
          missedCalls,
          conversionRate,
          pendingFollowUps,
          overdueFollowUps,
        },
        charts: {
          dailyCalls: dailyCallsChart,
          branchPerformance,
          monthlyConversion: Object.values(monthlyMap),
          employeeProductivity: topEmployees,
          leadStatusDistribution,
        },
        widgets: {
          recentActivities,
          topBranches: branchPerformance.slice(0, 4),
          topEmployees,
          missedCallAlerts,
          overdueFollowUps: overdueFollowUpList,
          liveAvailability: employeeProductivity.map((e) => ({
            _id: e._id,
            userId: e.userId,
            fullName: e.fullName,
            extension: e.extension,
            role: e.role,
            branchName: e.branchName,
            availabilityStatus: e.availabilityStatus,
          })),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};
