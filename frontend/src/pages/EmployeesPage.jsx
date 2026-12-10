import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Users, Plus, Search, Edit3, Power, Phone } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { TableSkeleton, EmptyState } from '../components/ui/Feedback';

const EMPTY_EMP = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
  branchId: '',
  teamId: '',
  role: 'employee',
  extension: '',
  dailyCallTarget: 45,
};

export const EmployeesPage = () => {
  const { user, selectedBranchId } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [branches, setBranches] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_EMP);
  const [saving, setSaving] = useState(false);

  const canManage = user?.role === 'super_admin' || user?.role === 'branch_admin';

  const loadData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedBranchId && selectedBranchId !== 'all') params.append('branchId', selectedBranchId);
      if (roleFilter) params.append('role', roleFilter);
      if (search.trim()) params.append('search', search.trim());

      const [empRes, brRes, tmRes] = await Promise.all([
        api.get(`/employees?${params.toString()}`),
        api.get('/branches'),
        api.get('/teams'),
      ]);
      setEmployees(empRes.data.data || []);
      setBranches(brRes.data.data || []);
      setTeams(tmRes.data.data || []);
    } catch {
      toast.error('Failed to load employees');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedBranchId, roleFilter]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_EMP,
      branchId: user?.role === 'super_admin' ? branches[0]?._id || '' : user?.branchId?._id || '',
    });
    setModalOpen(true);
  };

  const openEdit = (emp) => {
    setEditing(emp);
    setForm({
      fullName: emp.fullName,
      email: emp.email,
      phone: emp.phone,
      password: '',
      branchId: emp.branchId?._id || '',
      teamId: emp.teamId?._id || '',
      role: emp.role,
      extension: emp.extension,
      dailyCallTarget: emp.dailyCallTarget || 45,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/employees/${editing._id}`, form);
        toast.success('Employee updated');
      } else {
        const res = await api.post('/employees', form);
        toast.success(res.data.message || 'Employee created');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save employee');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (emp) => {
    try {
      const res = await api.patch(`/employees/${emp._id}/toggle-status`);
      toast.success(res.data.message);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900">Employee Management</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Unique extensions, role provisioning, availability status, and branch performance
          </p>
        </div>
        {canManage && (
          <button type="button" onClick={openCreate} className="enterprise-btn-primary">
            <Plus className="w-4 h-4" />
            Add Employee
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="enterprise-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadData()}
            placeholder="Search by name, ID, extension, email, or phone..."
            className="enterprise-input pl-9"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="enterprise-select sm:w-48"
        >
          <option value="">All Roles</option>
          <option value="branch_admin">Branch Admin</option>
          <option value="team_leader">Team Leader</option>
          <option value="employee">Employee</option>
        </select>
        <button type="button" onClick={loadData} className="enterprise-btn-secondary">
          Search
        </button>
      </div>

      {loading ? (
        <TableSkeleton />
      ) : employees.length === 0 ? (
        <EmptyState icon={Users} title="No employees found" description="Try adjusting filters or add a new employee." />
      ) : (
        <div className="enterprise-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Ext</th>
                  <th className="px-4 py-3">Branch / Team</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Availability</th>
                  <th className="px-4 py-3">Performance</th>
                  <th className="px-4 py-3">Status</th>
                  {canManage && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {employees.map((emp) => (
                  <tr key={emp._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-navy-900">{emp.fullName}</div>
                      <div className="text-slate-500">
                        {emp.employeeId} • {emp.email}
                      </div>
                      <div className="text-slate-400 flex items-center gap-1 mt-0.5">
                        <Phone className="w-3 h-3" /> {emp.phone}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono font-semibold px-2 py-1 rounded bg-slate-100 text-navy-900">
                        {emp.extension}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-700">{emp.branchId?.name || 'Organization HQ'}</div>
                      <div className="text-slate-400">{emp.teamId?.name || 'No team'}</div>
                    </td>
                    <td className="px-4 py-3 capitalize">{emp.role.replace('_', ' ')}</td>
                    <td className="px-4 py-3">
                      <Badge label={emp.availabilityStatus.replace('_', ' ')} variant={emp.availabilityStatus} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-navy-900">
                        {emp.metrics?.totalCalls || 0} calls • {emp.metrics?.convertedLeads || 0} conv
                      </div>
                      <div className="text-slate-500">
                        {emp.metrics?.conversionRate || 0}% conv rate
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge label={emp.accountStatus} />
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(emp)}
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                          title="Edit"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(emp)}
                          className={`p-1.5 rounded-lg border ${
                            emp.accountStatus === 'active'
                              ? 'border-amber-200 text-amber-600 hover:bg-amber-50'
                              : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'
                          }`}
                          title={emp.accountStatus === 'active' ? 'Deactivate' : 'Activate'}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.fullName}` : 'Add New Employee'}
        subtitle="Unique Employee ID and Extension are auto-generated if left blank."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="enterprise-input"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Work Email *</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="enterprise-input"
                disabled={Boolean(editing)}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number *</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="enterprise-input"
                placeholder="+91 98200 12345"
                required
              />
            </div>
            {!editing && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Password</label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="enterprise-input"
                  placeholder="Default: Connect@123"
                />
              </div>
            )}
            {editing && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Extension</label>
                <input
                  type="text"
                  value={form.extension}
                  onChange={(e) => setForm({ ...form, extension: e.target.value })}
                  className="enterprise-input"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Branch</label>
              <select
                value={form.branchId}
                onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                className="enterprise-select"
                disabled={user?.role !== 'super_admin'}
              >
                <option value="">Select Branch</option>
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Team</label>
              <select
                value={form.teamId}
                onChange={(e) => setForm({ ...form, teamId: e.target.value })}
                className="enterprise-select"
              >
                <option value="">No Team</option>
                {teams
                  .filter((t) => !form.branchId || String(t.branchId?._id || t.branchId) === String(form.branchId))
                  .map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="enterprise-select"
              >
                <option value="employee">Employee</option>
                <option value="team_leader">Team Leader</option>
                <option value="branch_admin">Branch Admin</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="enterprise-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="enterprise-btn-primary">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Employee'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
