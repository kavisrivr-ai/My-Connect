const jwt = require('jsonwebtoken');
const config = require('../config/env');
const User = require('../models/User');

/**
 * Verify JWT token and attach authenticated user to req.user
 */
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Authentication required. Please log in.' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, config.jwtSecret);

    const user = await User.findById(decoded.id)
      .populate('branchId', 'name code status location')
      .populate('teamId', 'name code')
      .populate('employeeProfileId', 'employeeId extension availabilityStatus accountStatus');

    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'Account is inactive or not found.' });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Invalid or expired session token.' });
  }
};

/**
 * Enforce role-based access control on backend routes
 * @param  {...string} allowedRoles
 */
const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }
    next();
  };
};

/**
 * Enforce strict branch-level and role-level data isolation
 * Returns a MongoDB filter object scoped to the authenticated user's permissions.
 */
const buildScopeFilter = (user, requestedBranchId = null) => {
  const filter = {};
  if (user.role === 'super_admin') {
    if (requestedBranchId && requestedBranchId !== 'all') {
      filter.branchId = requestedBranchId;
    }
    return filter;
  }

  if (user.branchId) {
    filter.branchId = user.branchId._id || user.branchId;
  }

  if (user.role === 'team_leader') {
    if (user.teamId) {
      filter.teamId = user.teamId._id || user.teamId;
    }
  } else if (user.role === 'employee') {
    filter.assignedEmployeeId = user._id;
  }

  return filter;
};

module.exports = {
  authenticate,
  authorizeRoles,
  buildScopeFilter,
};
