const Lead = require('../models/Lead');
const Customer = require('../models/Customer');
const Employee = require('../models/Employee');
const { buildScopeFilter } = require('../middleware/auth');

exports.globalSearch = async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    if (!q || q.length < 2) {
      return res.json({ success: true, data: { leads: [], customers: [], employees: [] } });
    }

    const regex = new RegExp(q, 'i');
    const leadScope = buildScopeFilter(req.user);
    const branchScope =
      req.user.role === 'super_admin'
        ? {}
        : { branchId: req.user.branchId?._id || req.user.branchId };

    const [leads, customers, employees] = await Promise.all([
      Lead.find({
        ...leadScope,
        $or: [{ customerName: regex }, { leadId: regex }, { phone: regex }, { company: regex }],
      })
        .limit(5)
        .select('leadId customerName phone status company')
        .lean(),
      Customer.find({
        ...branchScope,
        $or: [{ name: regex }, { phone: regex }, { customerCode: regex }, { company: regex }],
      })
        .limit(5)
        .select('customerCode name phone company status')
        .lean(),
      req.user.role === 'employee'
        ? []
        : Employee.find({
            ...branchScope,
            $or: [{ fullName: regex }, { employeeId: regex }, { extension: regex }],
          })
            .limit(5)
            .select('employeeId fullName extension role')
            .lean(),
    ]);

    res.json({ success: true, data: { leads, customers, employees } });
  } catch (error) {
    next(error);
  }
};
