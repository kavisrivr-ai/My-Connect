const jwt = require('jsonwebtoken');
const config = require('../config/env');
const User = require('../models/User');
const Employee = require('../models/Employee');
const { logAudit } = require('../utils/auditLogger');
const { emitToBranch } = require('../services/socketService');

const signToken = (user) => {
  return jwt.sign({ id: user._id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() })
      .select('+password')
      .populate('branchId', 'name code status location')
      .populate('teamId', 'name code')
      .populate('employeeProfileId', 'employeeId extension availabilityStatus accountStatus');

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Your account is deactivated. Contact administrator.' });
    }

    user.lastLogin = new Date();
    await user.save();

    if (user.employeeProfileId) {
      await Employee.findByIdAndUpdate(user.employeeProfileId._id, { availabilityStatus: 'available' });
    }

    const token = signToken(user);

    await logAudit({
      actor: user,
      action: 'USER_LOGIN',
      targetType: 'User',
      targetId: user._id,
      description: `${user.name} (${user.role}) logged into MY CONNECT`,
      req,
    });

    const userObj = user.toObject();
    delete userObj.password;

    res.json({
      success: true,
      token,
      user: userObj,
    });
  } catch (error) {
    next(error);
  }
};

exports.getMe = async (req, res, next) => {
  try {
    res.json({
      success: true,
      user: req.user,
    });
  } catch (error) {
    next(error);
  }
};

exports.logout = async (req, res, next) => {
  try {
    if (req.user?.employeeProfileId) {
      const empId = req.user.employeeProfileId._id || req.user.employeeProfileId;
      await Employee.findByIdAndUpdate(empId, { availabilityStatus: 'offline' });
      emitToBranch(String(req.user.branchId?._id || req.user.branchId), 'employee:availability', {
        userId: req.user._id,
        employeeId: empId,
        availabilityStatus: 'offline',
      });
    }

    await logAudit({
      actor: req.user,
      action: 'USER_LOGOUT',
      targetType: 'User',
      targetId: req.user._id,
      description: `${req.user.name} logged out`,
      req,
    });

    res.json({ success: true, message: 'Logged out successfully.' });
  } catch (error) {
    next(error);
  }
};

exports.updateAvailability = async (req, res, next) => {
  try {
    const { availabilityStatus } = req.body;
    const allowed = ['available', 'on_call', 'busy', 'offline'];
    if (!allowed.includes(availabilityStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid availability status.' });
    }

    const empId = req.user.employeeProfileId?._id || req.user.employeeProfileId;
    if (empId) {
      const updated = await Employee.findByIdAndUpdate(
        empId,
        { availabilityStatus },
        { new: true }
      );
      emitToBranch(String(req.user.branchId?._id || req.user.branchId), 'employee:availability', {
        userId: req.user._id,
        employeeId: empId,
        availabilityStatus,
        fullName: req.user.name,
      });
      return res.json({ success: true, availabilityStatus: updated.availabilityStatus });
    }

    res.json({ success: true, availabilityStatus });
  } catch (error) {
    next(error);
  }
};
