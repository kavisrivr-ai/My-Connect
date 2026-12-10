const XLSX = require('xlsx');
const Lead = require('../models/Lead');
const Customer = require('../models/Customer');
const User = require('../models/User');
const { buildScopeFilter } = require('../middleware/auth');
const { computeLeadScore } = require('../services/aiInsightsService');
const { createNotification } = require('../services/notificationService');
const { logAudit } = require('../utils/auditLogger');

const ensureCustomerForLead = async ({ customerName, phone, email, company, location, branchId, assignedEmployeeId }) => {
  let customer = await Customer.findOne({ phone: phone.trim() });
  if (!customer) {
    customer = await Customer.create({
      name: customerName.trim(),
      phone: phone.trim(),
      email: email || '',
      company: company || '',
      location: location || '',
      branchId,
      assignedEmployeeId: assignedEmployeeId || null,
      status: 'prospect',
    });
  }
  return customer;
};

exports.getLeads = async (req, res, next) => {
  try {
    const scope = buildScopeFilter(req.user, req.query.branchId);
    const filter = { ...scope };

    if (req.query.status && req.query.status !== 'all') filter.status = req.query.status;
    if (req.query.priority && req.query.priority !== 'all') filter.priority = req.query.priority;
    if (req.query.source && req.query.source !== 'all') filter.source = req.query.source;
    if (req.query.assignedEmployeeId) filter.assignedEmployeeId = req.query.assignedEmployeeId;

    if (req.query.search) {
      const regex = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [
        { leadId: regex },
        { customerName: regex },
        { phone: regex },
        { email: regex },
        { company: regex },
        { location: regex },
      ];
    }

    const leads = await Lead.find(filter)
      .populate('branchId', 'name code')
      .populate('assignedEmployeeId', 'name email')
      .populate('teamId', 'name code')
      .populate('customerId', 'customerCode sentiment')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: leads });
  } catch (error) {
    next(error);
  }
};

exports.getLeadById = async (req, res, next) => {
  try {
    const lead = await Lead.findById(req.params.id)
      .populate('branchId', 'name code location')
      .populate('assignedEmployeeId', 'name email phone')
      .populate('teamId', 'name code')
      .populate('customerId');

    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found.' });
    }

    if (
      req.user.role !== 'super_admin' &&
      String(lead.branchId?._id || lead.branchId) !==
        String(req.user.branchId?._id || req.user.branchId)
    ) {
      return res.status(403).json({ success: false, message: 'Branch isolation enforced.' });
    }

    if (
      req.user.role === 'employee' &&
      String(lead.assignedEmployeeId?._id || lead.assignedEmployeeId) !== String(req.user._id)
    ) {
      return res.status(403).json({ success: false, message: 'Access denied to unassigned lead.' });
    }

    res.json({ success: true, data: lead });
  } catch (error) {
    next(error);
  }
};

exports.createLead = async (req, res, next) => {
  try {
    const {
      customerName,
      phone,
      email,
      company,
      location,
      source,
      assignedEmployeeId,
      branchId,
      teamId,
      priority,
      status,
      estimatedValue,
      nextFollowUpDate,
      notes,
    } = req.body;

    if (!customerName || !phone) {
      return res.status(400).json({ success: false, message: 'Customer name and phone are required.' });
    }

    const resolvedBranchId =
      req.user.role === 'super_admin'
        ? branchId
        : req.user.branchId?._id || req.user.branchId;

    if (!resolvedBranchId) {
      return res.status(400).json({ success: false, message: 'Branch is required.' });
    }

    let resolvedTeamId = teamId || null;
    if (assignedEmployeeId && !resolvedTeamId) {
      const assignee = await User.findById(assignedEmployeeId);
      if (assignee?.teamId) resolvedTeamId = assignee.teamId;
    }

    const customer = await ensureCustomerForLead({
      customerName,
      phone,
      email,
      company,
      location,
      branchId: resolvedBranchId,
      assignedEmployeeId: assignedEmployeeId || null,
    });

    const leadObj = {
      customerId: customer._id,
      customerName: customerName.trim(),
      phone: phone.trim(),
      email: email || '',
      company: company || '',
      location: location || '',
      source: source || 'Website',
      assignedEmployeeId: assignedEmployeeId || (req.user.role === 'employee' ? req.user._id : null),
      branchId: resolvedBranchId,
      teamId: resolvedTeamId,
      priority: priority || 'Medium',
      status: status || 'New',
      estimatedValue: Number(estimatedValue) || 25000,
      nextFollowUpDate: nextFollowUpDate || null,
      notes: notes || '',
      timeline: [
        {
          action: 'LEAD_CREATED',
          description: `Lead created by ${req.user.name}`,
          performedBy: req.user._id,
          performedByName: req.user.name,
        },
      ],
    };

    const scoreInfo = computeLeadScore(leadObj);
    Object.assign(leadObj, {
      aiScore: scoreInfo.aiScore,
      aiPriority: scoreInfo.aiPriority,
      aiReason: scoreInfo.aiReason,
      aiNextAction: scoreInfo.aiNextAction,
    });

    const lead = await Lead.create(leadObj);

    if (lead.assignedEmployeeId) {
      await createNotification({
        recipientId: lead.assignedEmployeeId,
        branchId: resolvedBranchId,
        type: 'lead_assigned',
        title: 'New Lead Assigned',
        message: `${lead.customerName} (${lead.company || lead.phone}) was assigned to you.`,
        link: `/leads/${lead._id}`,
        metadata: { leadId: lead._id },
      });
    }

    await logAudit({
      actor: req.user,
      action: 'LEAD_CREATED',
      targetType: 'Lead',
      targetId: lead._id,
      branchId: resolvedBranchId,
      description: `Created lead ${lead.leadId} for ${lead.customerName}`,
      req,
    });

    const populated = await Lead.findById(lead._id)
      .populate('branchId', 'name code')
      .populate('assignedEmployeeId', 'name email')
      .populate('teamId', 'name code');

    res.status(201).json({ success: true, data: populated, message: 'Lead created successfully.' });
  } catch (error) {
    next(error);
  }
};

exports.updateLead = async (req, res, next) => {
  try {
    const lead = await Lead.findById(req.params.id);
    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found.' });
    }

    if (
      req.user.role !== 'super_admin' &&
      String(lead.branchId) !== String(req.user.branchId?._id || req.user.branchId)
    ) {
      return res.status(403).json({ success: false, message: 'Branch isolation enforced.' });
    }

    const prevStatus = lead.status;
    const prevAssignee = lead.assignedEmployeeId ? String(lead.assignedEmployeeId) : null;

    const updatableFields = [
      'customerName',
      'phone',
      'email',
      'company',
      'location',
      'source',
      'priority',
      'status',
      'estimatedValue',
      'nextFollowUpDate',
      'notes',
      'sentiment',
      'assignedEmployeeId',
      'teamId',
    ];

    updatableFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        lead[field] = req.body[field];
      }
    });

    if (prevStatus !== lead.status) {
      lead.timeline.push({
        action: 'STATUS_CHANGED',
        description: `Status changed from ${prevStatus} to ${lead.status}`,
        performedBy: req.user._id,
        performedByName: req.user.name,
      });

      if (lead.status === 'Converted' && lead.customerId) {
        await Customer.findByIdAndUpdate(lead.customerId, { status: 'converted' });
      }
    }

    const newAssignee = lead.assignedEmployeeId ? String(lead.assignedEmployeeId) : null;
    if (newAssignee && newAssignee !== prevAssignee) {
      const empUser = await User.findById(newAssignee);
      if (empUser?.teamId) lead.teamId = empUser.teamId;

      lead.timeline.push({
        action: 'LEAD_ASSIGNED',
        description: `Assigned to ${empUser?.name || 'Employee'} by ${req.user.name}`,
        performedBy: req.user._id,
        performedByName: req.user.name,
      });

      await createNotification({
        recipientId: newAssignee,
        branchId: lead.branchId,
        type: prevAssignee ? 'lead_reassigned' : 'lead_assigned',
        title: prevAssignee ? 'Lead Reassigned to You' : 'New Lead Assigned',
        message: `${lead.customerName} (${lead.leadId}) has been assigned to you.`,
        link: `/leads/${lead._id}`,
      });
    }

    const scoreInfo = computeLeadScore(lead);
    lead.aiScore = scoreInfo.aiScore;
    lead.aiPriority = scoreInfo.aiPriority;
    lead.aiReason = scoreInfo.aiReason;
    lead.aiNextAction = scoreInfo.aiNextAction;

    await lead.save();

    await logAudit({
      actor: req.user,
      action: prevStatus !== lead.status ? 'LEAD_STATUS_CHANGED' : 'LEAD_UPDATED',
      targetType: 'Lead',
      targetId: lead._id,
      branchId: lead.branchId,
      description: `Updated lead ${lead.leadId} (Status: ${lead.status})`,
      req,
    });

    const populated = await Lead.findById(lead._id)
      .populate('branchId', 'name code')
      .populate('assignedEmployeeId', 'name email')
      .populate('teamId', 'name code');

    res.json({ success: true, data: populated, message: 'Lead updated successfully.' });
  } catch (error) {
    next(error);
  }
};

exports.bulkAssignLeads = async (req, res, next) => {
  try {
    const { leadIds, assignedEmployeeId } = req.body;
    if (!Array.isArray(leadIds) || leadIds.length === 0 || !assignedEmployeeId) {
      return res.status(400).json({
        success: false,
        message: 'Select at least one lead and a target employee.',
      });
    }

    const assignee = await User.findById(assignedEmployeeId);
    if (!assignee) {
      return res.status(404).json({ success: false, message: 'Target employee not found.' });
    }

    const filter = { _id: { $in: leadIds } };
    if (req.user.role !== 'super_admin') {
      filter.branchId = req.user.branchId?._id || req.user.branchId;
    }

    const result = await Lead.updateMany(filter, {
      $set: {
        assignedEmployeeId: assignee._id,
        teamId: assignee.teamId || null,
      },
      $push: {
        timeline: {
          action: 'BULK_ASSIGNED',
          description: `Bulk assigned to ${assignee.name} by ${req.user.name}`,
          performedBy: req.user._id,
          performedByName: req.user.name,
        },
      },
    });

    await createNotification({
      recipientId: assignee._id,
      branchId: assignee.branchId,
      type: 'lead_assigned',
      title: 'Bulk Leads Assigned',
      message: `${result.modifiedCount} leads were assigned to you by ${req.user.name}.`,
      link: '/leads',
    });

    await logAudit({
      actor: req.user,
      action: 'LEAD_ASSIGNED',
      targetType: 'Lead',
      branchId: assignee.branchId,
      description: `Bulk assigned ${result.modifiedCount} leads to ${assignee.name}`,
      req,
    });

    res.json({
      success: true,
      modifiedCount: result.modifiedCount,
      message: `Assigned ${result.modifiedCount} leads to ${assignee.name}.`,
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteLead = async (req, res, next) => {
  try {
    const lead = await Lead.findById(req.params.id);
    if (!lead) {
      return res.status(404).json({ success: false, message: 'Lead not found.' });
    }

    if (
      req.user.role !== 'super_admin' &&
      String(lead.branchId) !== String(req.user.branchId?._id || req.user.branchId)
    ) {
      return res.status(403).json({ success: false, message: 'Branch isolation enforced.' });
    }

    await Lead.findByIdAndDelete(req.params.id);

    await logAudit({
      actor: req.user,
      action: 'LEAD_DELETED',
      targetType: 'Lead',
      targetId: req.params.id,
      branchId: lead.branchId,
      description: `Deleted lead ${lead.leadId} (${lead.customerName})`,
      req,
    });

    res.json({ success: true, message: 'Lead deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

exports.importLeads = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload a CSV or Excel file.' });
    }

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const firstSheetName = workbook.SheetNames[0];
    const rows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheetName]);

    if (!rows || rows.length === 0) {
      return res.status(400).json({ success: false, message: 'Uploaded file contains no rows.' });
    }

    const resolvedBranchId =
      req.user.role === 'super_admin'
        ? req.body.branchId || req.user.branchId?._id || req.user.branchId
        : req.user.branchId?._id || req.user.branchId;

    if (!resolvedBranchId) {
      return res.status(400).json({ success: false, message: 'Target branch is required for import.' });
    }

    let createdCount = 0;
    const errors = [];

    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i];
      const customerName = row.customerName || row.name || row['Customer Name'] || row.Name;
      const phone = String(row.phone || row.Phone || row['Phone Number'] || '').trim();

      if (!customerName || !phone) {
        errors.push(`Row ${i + 2}: Missing name or phone`);
        continue;
      }

      const customer = await ensureCustomerForLead({
        customerName: String(customerName),
        phone,
        email: row.email || row.Email || '',
        company: row.company || row.Company || '',
        location: row.location || row.Location || '',
        branchId: resolvedBranchId,
      });

      const leadPayload = {
        customerId: customer._id,
        customerName: String(customerName).trim(),
        phone,
        email: String(row.email || row.Email || '').trim(),
        company: String(row.company || row.Company || '').trim(),
        location: String(row.location || row.Location || '').trim(),
        source: 'CSV Import',
        branchId: resolvedBranchId,
        priority: ['High', 'Medium', 'Low'].includes(row.priority || row.Priority)
          ? row.priority || row.Priority
          : 'Medium',
        status: 'New',
        estimatedValue: Number(row.estimatedValue || row.Value) || 25000,
        timeline: [
          {
            action: 'CSV_IMPORT',
            description: `Imported via CSV/Excel by ${req.user.name}`,
            performedBy: req.user._id,
            performedByName: req.user.name,
          },
        ],
      };

      const scoreInfo = computeLeadScore(leadPayload);
      Object.assign(leadPayload, scoreInfo);
      await Lead.create(leadPayload);
      createdCount += 1;
    }

    await logAudit({
      actor: req.user,
      action: 'LEADS_IMPORTED',
      targetType: 'Lead',
      branchId: resolvedBranchId,
      description: `Imported ${createdCount} leads from file ${req.file.originalname}`,
      req,
    });

    res.status(201).json({
      success: true,
      createdCount,
      errors,
      message: `Successfully imported ${createdCount} leads.`,
    });
  } catch (error) {
    next(error);
  }
};
