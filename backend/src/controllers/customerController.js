const Customer = require('../models/Customer');
const Lead = require('../models/Lead');
const Call = require('../models/Call');
const CallDisposition = require('../models/CallDisposition');
const FollowUp = require('../models/FollowUp');
const { buildScopeFilter } = require('../middleware/auth');
const { logAudit } = require('../utils/auditLogger');

exports.getCustomers = async (req, res, next) => {
  try {
    const scope = buildScopeFilter(req.user, req.query.branchId);
    const filter = { ...scope };

    if (req.query.status) filter.status = req.query.status;
    if (req.query.sentiment) filter.sentiment = req.query.sentiment;
    if (req.query.search) {
      const regex = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [
        { name: regex },
        { phone: regex },
        { email: regex },
        { company: regex },
        { customerCode: regex },
      ];
    }

    const customers = await Customer.find(filter)
      .populate('branchId', 'name code')
      .populate('assignedEmployeeId', 'name email')
      .sort({ createdAt: -1 })
      .lean();

    res.json({ success: true, data: customers });
  } catch (error) {
    next(error);
  }
};

exports.getCustomer360 = async (req, res, next) => {
  try {
    const { id } = req.params;
    const customer = await Customer.findById(id)
      .populate('branchId', 'name code location')
      .populate('assignedEmployeeId', 'name email phone')
      .lean();

    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    if (
      req.user.role !== 'super_admin' &&
      String(customer.branchId?._id || customer.branchId) !==
        String(req.user.branchId?._id || req.user.branchId)
    ) {
      return res.status(403).json({ success: false, message: 'Branch isolation enforced.' });
    }

    const [leads, calls, followUps] = await Promise.all([
      Lead.find({ customerId: id }).populate('assignedEmployeeId', 'name').sort({ createdAt: -1 }).lean(),
      Call.find({ customerId: id })
        .populate('employeeId', 'name')
        .populate('dispositionId')
        .sort({ startedAt: -1 })
        .lean(),
      FollowUp.find({ customerId: id }).populate('employeeId', 'name').sort({ scheduledAt: -1 }).lean(),
    ]);

    const dispositions = await CallDisposition.find({ customerId: id })
      .populate('employeeId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    // Build chronological unified interaction timeline
    const timeline = [];
    leads.forEach((l) => {
      timeline.push({
        id: `lead-${l._id}`,
        type: 'lead',
        title: `Lead ${l.leadId} (${l.status})`,
        description: `Source: ${l.source} • Priority: ${l.priority}`,
        actor: l.assignedEmployeeId?.name || 'Unassigned',
        timestamp: l.createdAt,
      });
    });

    calls.forEach((c) => {
      timeline.push({
        id: `call-${c._id}`,
        type: 'call',
        title: `${c.direction === 'incoming' ? 'Incoming' : 'Outgoing'} Call (${c.status})`,
        description: `Duration: ${c.durationSeconds}s${c.dispositionId ? ` • Outcome: ${c.dispositionId.outcome}` : ''}`,
        actor: c.employeeId?.name || 'Agent',
        timestamp: c.startedAt,
      });
    });

    dispositions.forEach((d) => {
      timeline.push({
        id: `disp-${d._id}`,
        type: 'disposition',
        title: `Call Disposition: ${d.outcome}`,
        description: `${d.customerResponse}${d.notes ? ` — ${d.notes}` : ''}`,
        actor: d.employeeId?.name || 'Agent',
        sentiment: d.sentiment,
        timestamp: d.createdAt,
      });
    });

    followUps.forEach((f) => {
      timeline.push({
        id: `fu-${f._id}`,
        type: 'followup',
        title: `Follow-up (${f.status}): ${f.title}`,
        description: f.notes || `Scheduled for ${new Date(f.scheduledAt).toLocaleString()}`,
        actor: f.employeeId?.name || 'Agent',
        timestamp: f.scheduledAt,
      });
    });

    (customer.internalNotes || []).forEach((n) => {
      timeline.push({
        id: `note-${n._id}`,
        type: 'note',
        title: `Internal Note (${n.sentiment})`,
        description: n.text,
        actor: n.createdByName,
        sentiment: n.sentiment,
        timestamp: n.createdAt,
      });
    });

    timeline.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    res.json({
      success: true,
      data: {
        customer,
        leads,
        calls,
        dispositions,
        followUps,
        timeline,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.createCustomer = async (req, res, next) => {
  try {
    const { name, phone, email, company, location, branchId, assignedEmployeeId, status, sentiment } = req.body;
    if (!name || !phone) {
      return res.status(400).json({ success: false, message: 'Customer name and phone are required.' });
    }

    const normalizedPhone = phone.trim();
    const duplicate = await Customer.findOne({ phone: normalizedPhone });
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: `Duplicate prevented: customer with phone ${normalizedPhone} already exists (${duplicate.name}).`,
        existingCustomer: duplicate,
      });
    }

    const resolvedBranchId =
      req.user.role === 'super_admin' ? branchId : req.user.branchId?._id || req.user.branchId;

    const customer = await Customer.create({
      name: name.trim(),
      phone: normalizedPhone,
      email: email || '',
      company: company || '',
      location: location || '',
      branchId: resolvedBranchId,
      assignedEmployeeId: assignedEmployeeId || req.user._id,
      status: status || 'prospect',
      sentiment: sentiment || 'Neutral',
    });

    await logAudit({
      actor: req.user,
      action: 'CUSTOMER_CREATED',
      targetType: 'Customer',
      targetId: customer._id,
      branchId: resolvedBranchId,
      description: `Created customer ${customer.name} (${customer.phone})`,
      req,
    });

    res.status(201).json({ success: true, data: customer, message: 'Customer created successfully.' });
  } catch (error) {
    next(error);
  }
};

exports.addCustomerNote = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { text, sentiment } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ success: false, message: 'Note text is required.' });
    }

    const customer = await Customer.findById(id);
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    if (
      req.user.role !== 'super_admin' &&
      String(customer.branchId) !== String(req.user.branchId?._id || req.user.branchId)
    ) {
      return res.status(403).json({ success: false, message: 'Branch isolation enforced.' });
    }

    customer.internalNotes.push({
      text: text.trim(),
      sentiment: sentiment || 'Neutral',
      createdBy: req.user._id,
      createdByName: req.user.name,
    });
    if (sentiment) {
      customer.sentiment = sentiment;
    }
    await customer.save();

    res.json({ success: true, data: customer, message: 'Interaction note added.' });
  } catch (error) {
    next(error);
  }
};
