const Employee = require('../models/Employee');
const User = require('../models/User');
const Lead = require('../models/Lead');
const Call = require('../models/Call');
const { logAudit } = require('../utils/auditLogger');
const { createNotification } = require('../services/notificationService');

const generateNextExtension = async () => {
  const employees = await Employee.find({}, 'extension').lean();
  const used = new Set(employees.map((e) => Number(e.extension)).filter((n) => !Number.isNaN(n)));
  let ext = 1001;
  while (used.has(ext)) {
    ext += 1;
  }
  return String(ext);
};

const generateNextEmployeeId = async () => {
  const count = await Employee.countDocuments();
  let num = count + 1;
  let candidate = `MC-EMP-${String(num).padStart(3, '0')}`;
  while (await Employee.exists({ employeeId: candidate })) {
    num += 1;
    candidate = `MC-EMP-${String(num).padStart(3, '0')}`;
  }
  return candidate;
};

exports.getEmployees = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role !== 'super_admin') {
      filter.branchId = req.user.branchId?._id || req.user.branchId;
    } else if (req.query.branchId && req.query.branchId !== 'all') {
      filter.branchId = req.query.branchId;
    }

    if (req.user.role === 'team_leader' && req.user.teamId) {
      filter.teamId = req.user.teamId._id || req.user.teamId;
    } else if (req.query.teamId) {
      filter.teamId = req.query.teamId;
    }

    if (req.query.role) {
      filter.role = req.query.role;
    }
    if (req.query.accountStatus) {
      filter.accountStatus = req.query.accountStatus;
    }
    if (req.query.search) {
      const regex = new RegExp(req.query.search.trim(), 'i');
      filter.$or = [
        { fullName: regex },
        { email: regex },
        { employeeId: regex },
        { extension: regex },
        { phone: regex },
      ];
    }

    const employees = await Employee.find(filter)
      .populate('branchId', 'name code')
      .populate('teamId', 'name code')
      .sort({ createdAt: -1 })
      .lean();

    const enriched = await Promise.all(
      employees.map(async (emp) => {
        const [totalCalls, answeredCalls, assignedLeads, convertedLeads] = await Promise.all([
          Call.countDocuments({ employeeId: emp.userId }),
          Call.countDocuments({ employeeId: emp.userId, status: 'completed' }),
          Lead.countDocuments({ assignedEmployeeId: emp.userId }),
          Lead.countDocuments({ assignedEmployeeId: emp.userId, status: 'Converted' }),
        ]);

        return {
          ...emp,
          metrics: {
            totalCalls,
            answeredCalls,
            assignedLeads,
            convertedLeads,
            conversionRate: assignedLeads > 0 ? Number(((convertedLeads / assignedLeads) * 100).toFixed(1)) : 0,
          },
        };
      })
    );

    res.json({ success: true, data: enriched });
  } catch (error) {
    next(error);
  }
};

exports.createEmployee = async (req, res, next) => {
  try {
    const {
      employeeId,
      fullName,
      email,
      phone,
      password,
      branchId,
      teamId,
      role,
      extension,
      dailyCallTarget,
    } = req.body;

    if (!fullName || !email || !phone) {
      return res.status(400).json({
        success: false,
        message: 'Full name, email, and phone number are required.',
      });
    }

    const resolvedBranchId =
      req.user.role === 'super_admin'
        ? branchId
        : req.user.branchId?._id || req.user.branchId;

    const assignedRole = role || 'employee';
    if (req.user.role === 'branch_admin' && assignedRole === 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'Branch Admin cannot create a Super Admin.',
      });
    }

    if (assignedRole !== 'super_admin' && !resolvedBranchId) {
      return res.status(400).json({
        success: false,
        message: 'Branch is required for branch-level employees.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingEmail = await User.findOne({ email: normalizedEmail });
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: 'An employee or user with this email already exists.',
      });
    }

    const finalExtension = extension ? String(extension).trim() : await generateNextExtension();
    const existingExt = await Employee.findOne({ extension: finalExtension });
    if (existingExt) {
      return res.status(409).json({
        success: false,
        message: `Extension ${finalExtension} is already assigned to another employee.`,
      });
    }

    const finalEmployeeId = employeeId
      ? employeeId.toUpperCase().trim()
      : await generateNextEmployeeId();
    const existingEmpId = await Employee.findOne({ employeeId: finalEmployeeId });
    if (existingEmpId) {
      return res.status(409).json({
        success: false,
        message: `Employee ID ${finalEmployeeId} already exists.`,
      });
    }

    const newUser = await User.create({
      name: fullName.trim(),
      email: normalizedEmail,
      password: password || 'Connect@123',
      phone: phone.trim(),
      role: assignedRole,
      branchId: resolvedBranchId || null,
      teamId: teamId || null,
      isActive: true,
      permissions: {
        canAccessRecordings: assignedRole === 'super_admin' || assignedRole === 'branch_admin',
        canExportReports: true,
        canBulkAssignLeads: assignedRole !== 'employee',
      },
    });

    const newEmployee = await Employee.create({
      employeeId: finalEmployeeId,
      userId: newUser._id,
      fullName: fullName.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      branchId: resolvedBranchId || null,
      teamId: teamId || null,
      role: assignedRole,
      extension: finalExtension,
      accountStatus: 'active',
      availabilityStatus: 'available',
      dailyCallTarget: dailyCallTarget || 40,
    });

    newUser.employeeProfileId = newEmployee._id;
    await newUser.save();

    await logAudit({
      actor: req.user,
      action: 'EMPLOYEE_CREATED',
      targetType: 'Employee',
      targetId: newEmployee._id,
      branchId: resolvedBranchId,
      description: `Created employee ${newEmployee.fullName} (${newEmployee.employeeId}, Ext ${newEmployee.extension})`,
      req,
    });

    await createNotification({
      recipientId: newUser._id,
      branchId: resolvedBranchId,
      type: 'employee_update',
      title: 'Welcome to MY CONNECT',
      message: `Your account is active with extension ${newEmployee.extension}.`,
      link: '/dashboard',
    });

    const populated = await Employee.findById(newEmployee._id)
      .populate('branchId', 'name code')
      .populate('teamId', 'name code');

    res.status(201).json({
      success: true,
      data: populated,
      message: `Employee ${newEmployee.fullName} created with extension ${newEmployee.extension}.`,
    });
  } catch (error) {
    next(error);
  }
};

exports.updateEmployee = async (req, res, next) => {
  try {
    const { id } = req.params;
    const employee = await Employee.findById(id);
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }

    if (
      req.user.role !== 'super_admin' &&
      String(employee.branchId) !== String(req.user.branchId?._id || req.user.branchId)
    ) {
      return res.status(403).json({
        success: false,
        message: 'Branch isolation enforced: cannot edit employee from another branch.',
      });
    }

    const { fullName, phone, branchId, teamId, role, extension, accountStatus, dailyCallTarget } = req.body;

    if (extension && extension !== employee.extension) {
      const extExists = await Employee.findOne({ extension, _id: { $ne: id } });
      if (extExists) {
        return res.status(409).json({ success: false, message: `Extension ${extension} is already in use.` });
      }
      employee.extension = extension;
    }

    if (fullName) employee.fullName = fullName;
    if (phone) employee.phone = phone;
    if (req.user.role === 'super_admin' && branchId !== undefined) employee.branchId = branchId;
    if (teamId !== undefined) employee.teamId = teamId || null;
    if (role && (req.user.role === 'super_admin' || role !== 'super_admin')) employee.role = role;
    if (accountStatus) employee.accountStatus = accountStatus;
    if (dailyCallTarget) employee.dailyCallTarget = dailyCallTarget;

    await employee.save();

    await User.findByIdAndUpdate(employee.userId, {
      name: employee.fullName,
      phone: employee.phone,
      branchId: employee.branchId,
      teamId: employee.teamId,
      role: employee.role,
      isActive: employee.accountStatus === 'active',
    });

    await logAudit({
      actor: req.user,
      action: 'EMPLOYEE_UPDATED',
      targetType: 'Employee',
      targetId: employee._id,
      branchId: employee.branchId,
      description: `Updated employee ${employee.fullName} (${employee.employeeId})`,
      req,
    });

    const populated = await Employee.findById(id)
      .populate('branchId', 'name code')
      .populate('teamId', 'name code');

    res.json({ success: true, data: populated, message: 'Employee updated successfully.' });
  } catch (error) {
    next(error);
  }
};

exports.toggleEmployeeStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const employee = await Employee.findById(id);
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }

    if (
      req.user.role !== 'super_admin' &&
      String(employee.branchId) !== String(req.user.branchId?._id || req.user.branchId)
    ) {
      return res.status(403).json({ success: false, message: 'Branch isolation enforced.' });
    }

    employee.accountStatus = employee.accountStatus === 'active' ? 'inactive' : 'active';
    if (employee.accountStatus === 'inactive') {
      employee.availabilityStatus = 'offline';
    }
    await employee.save();

    await User.findByIdAndUpdate(employee.userId, {
      isActive: employee.accountStatus === 'active',
    });

    await logAudit({
      actor: req.user,
      action: 'EMPLOYEE_STATUS_TOGGLED',
      targetType: 'Employee',
      targetId: employee._id,
      branchId: employee.branchId,
      description: `${employee.fullName} account set to ${employee.accountStatus}`,
      req,
    });

    res.json({
      success: true,
      data: employee,
      message: `Employee ${employee.accountStatus === 'active' ? 'activated' : 'deactivated'} successfully.`,
    });
  } catch (error) {
    next(error);
  }
};
