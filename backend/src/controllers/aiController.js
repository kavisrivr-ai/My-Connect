const Lead = require('../models/Lead');
const FollowUp = require('../models/FollowUp');
const Employee = require('../models/Employee');
const Call = require('../models/Call');
const Customer = require('../models/Customer');
const config = require('../config/env');
const { buildScopeFilter } = require('../middleware/auth');
const { computeLeadScore } = require('../services/aiInsightsService');

exports.getSmartInsights = async (req, res, next) => {
  try {
    const scope = buildScopeFilter(req.user, req.query.branchId);
    const branchFilter = {};
    if (req.user.role !== 'super_admin') {
      branchFilter.branchId = req.user.branchId?._id || req.user.branchId;
    } else if (req.query.branchId && req.query.branchId !== 'all') {
      branchFilter.branchId = req.query.branchId;
    }

    const [leads, overdueFollowUps, employees, customers] = await Promise.all([
      Lead.find(scope)
        .populate('assignedEmployeeId', 'name')
        .populate('branchId', 'name code')
        .lean(),
      FollowUp.find({
        ...branchFilter,
        ...(req.user.role === 'employee' ? { employeeId: req.user._id } : {}),
        status: { $in: ['pending', 'rescheduled', 'overdue'] },
        scheduledAt: { $lt: new Date(Date.now() + 24 * 60 * 60 * 1000) },
      })
        .populate('leadId', 'leadId customerName phone status aiScore')
        .populate('employeeId', 'name')
        .sort({ scheduledAt: 1 })
        .limit(15)
        .lean(),
      Employee.find({ ...branchFilter, accountStatus: 'active' })
        .populate('branchId', 'name code')
        .lean(),
      Customer.find(branchFilter).lean(),
    ]);

    // A. AI Lead Scoring
    const scoredLeads = leads
      .map((l) => {
        const computed = computeLeadScore(l);
        return {
          ...l,
          aiScore: computed.aiScore,
          aiPriority: computed.aiPriority,
          aiReason: computed.aiReason,
          aiNextAction: computed.aiNextAction,
        };
      })
      .sort((a, b) => b.aiScore - a.aiScore);

    // B. Smart Follow-up Recommendations
    const urgentLeads = scoredLeads
      .filter((l) => !['Converted', 'Lost', 'Not Interested'].includes(l.status))
      .filter(
        (l) =>
          l.aiScore >= 70 ||
          (l.nextFollowUpDate && new Date(l.nextFollowUpDate) < new Date()) ||
          !l.lastContactedDate
      )
      .slice(0, 10)
      .map((l) => ({
        _id: l._id,
        leadId: l.leadId,
        customerName: l.customerName,
        phone: l.phone,
        status: l.status,
        aiScore: l.aiScore,
        aiPriority: l.aiPriority,
        urgencyReason:
          l.nextFollowUpDate && new Date(l.nextFollowUpDate) < new Date()
            ? 'Overdue follow-up detected'
            : !l.lastContactedDate
              ? 'Uncontacted lead awaiting first touchpoint'
              : 'High conversion probability score',
        recommendedAction: l.aiNextAction,
        assignedTo: l.assignedEmployeeId?.name || 'Unassigned',
      }));

    // C. Employee Performance Insights
    const employeeInsights = await Promise.all(
      employees.map(async (emp) => {
        const [totalCalls, answeredCalls, empLeads, convertedLeads] = await Promise.all([
          Call.countDocuments({ employeeId: emp.userId }),
          Call.countDocuments({ employeeId: emp.userId, status: 'completed' }),
          Lead.countDocuments({ assignedEmployeeId: emp.userId }),
          Lead.countDocuments({ assignedEmployeeId: emp.userId, status: 'Converted' }),
        ]);

        const answerRate = totalCalls > 0 ? Math.round((answeredCalls / totalCalls) * 100) : 0;
        const conversionRate = empLeads > 0 ? Number(((convertedLeads / empLeads) * 100).toFixed(1)) : 0;

        let suggestion = 'Maintain current cadence and focus on qualified pipeline velocity.';
        if (totalCalls < 5) {
          suggestion = 'Increase daily outbound call volume toward branch target.';
        } else if (answerRate < 50) {
          suggestion = 'Shift outreach blocks to peak connect hours (10:30 AM - 1:00 PM).';
        } else if (conversionRate < 15 && empLeads >= 3) {
          suggestion = 'Review discovery call script and schedule faster post-demo follow-ups.';
        } else if (conversionRate >= 25) {
          suggestion = 'Top performer — consider mentoring peers on objection handling.';
        }

        return {
          _id: emp._id,
          userId: emp.userId,
          fullName: emp.fullName,
          role: emp.role,
          branchName: emp.branchId?.name || 'HQ',
          totalCalls,
          answeredCalls,
          answerRate,
          assignedLeads: empLeads,
          convertedLeads,
          conversionRate,
          suggestion,
        };
      })
    );

    // D. Customer Sentiment Distribution
    const sentimentCounts = { Positive: 0, Neutral: 0, Negative: 0 };
    customers.forEach((c) => {
      if (sentimentCounts[c.sentiment] !== undefined) {
        sentimentCounts[c.sentiment] += 1;
      }
    });

    const sentimentDistribution = [
      { name: 'Positive', value: sentimentCounts.Positive },
      { name: 'Neutral', value: sentimentCounts.Neutral },
      { name: 'Negative', value: sentimentCounts.Negative },
    ];

    res.json({
      success: true,
      data: {
        engineInfo: {
          mode: config.openAiApiKey ? 'AI_ASSISTED' : 'RULE_BASED_DEMO',
          notice: config.openAiApiKey
            ? 'AI insights powered by configured API key.'
            : 'Transparent Rule-Based Smart Insights Engine (no external AI API key configured — scores computed deterministically from CRM attributes & call history).',
        },
        leadScoring: scoredLeads.slice(0, 20),
        followUpRecommendations: urgentLeads,
        overdueFollowUps,
        employeeInsights,
        sentimentDistribution,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.rescoreAllLeads = async (req, res, next) => {
  try {
    const scope = buildScopeFilter(req.user);
    const leads = await Lead.find(scope);
    for (const lead of leads) {
      const scoreInfo = computeLeadScore(lead);
      lead.aiScore = scoreInfo.aiScore;
      lead.aiPriority = scoreInfo.aiPriority;
      lead.aiReason = scoreInfo.aiReason;
      lead.aiNextAction = scoreInfo.aiNextAction;
      await lead.save();
    }
    res.json({
      success: true,
      updatedCount: leads.length,
      message: `Recalculated smart scores for ${leads.length} leads.`,
    });
  } catch (error) {
    next(error);
  }
};
