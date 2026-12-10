import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Building2, Plus, MapPin, Users, Target, Edit3, Trash2, Eye } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { TableSkeleton, EmptyState } from '../components/ui/Feedback';

const EMPTY_FORM = {
  name: '',
  code: '',
  city: '',
  state: '',
  address: '',
  managerName: '',
  phone: '',
  email: '',
  status: 'active',
  monthlyLeadTarget: 150,
};

export const BranchesPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const isSuperAdmin = user?.role === 'super_admin';

  const loadBranches = async () => {
    setLoading(true);
    try {
      const res = await api.get('/branches');
      setBranches(res.data.data || []);
    } catch {
      toast.error('Failed to load branches');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBranches();
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (branch) => {
    setEditing(branch);
    setForm({
      name: branch.name,
      code: branch.code,
      city: branch.location?.city || '',
      state: branch.location?.state || '',
      address: branch.location?.address || '',
      managerName: branch.managerName || '',
      phone: branch.phone || '',
      email: branch.email || '',
      status: branch.status || 'active',
      monthlyLeadTarget: branch.monthlyLeadTarget || 150,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        code: form.code,
        location: { city: form.city, state: form.state, address: form.address, country: 'India' },
        managerName: form.managerName,
        phone: form.phone,
        email: form.email,
        status: form.status,
        monthlyLeadTarget: Number(form.monthlyLeadTarget) || 150,
      };
      if (editing) {
        await api.put(`/branches/${editing._id}`, payload);
        toast.success('Branch updated');
      } else {
        await api.post('/branches', payload);
        toast.success('Branch created');
      }
      setModalOpen(false);
      loadBranches();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save branch');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await api.delete(`/branches/${deleteTarget._id}`);
      toast.success('Branch deleted');
      setDeleteTarget(null);
      loadBranches();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Cannot delete branch');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900">Branch Management</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {isSuperAdmin
              ? 'Manage regional branches, managers, targets, and branch-level isolation'
              : 'Branch-level isolation active: viewing your assigned branch only'}
          </p>
        </div>
        {isSuperAdmin && (
          <button type="button" onClick={openCreate} className="enterprise-btn-primary">
            <Plus className="w-4 h-4" />
            Add Branch
          </button>
        )}
      </div>

      {loading ? (
        <TableSkeleton />
      ) : branches.length === 0 ? (
        <EmptyState icon={Building2} title="No branches found" description="Create your first branch to start onboarding teams." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {branches.map((b) => (
            <div key={b._id} className="enterprise-card p-5 flex flex-col justify-between hover:shadow-elevated">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-electric-600">{b.code}</span>
                    <h3 className="text-base font-bold text-navy-900 mt-0.5">{b.name}</h3>
                  </div>
                  <Badge label={b.status} />
                </div>

                <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {b.location?.city}, {b.location?.state || b.location?.country}
                  </p>
                  <p>
                    Manager: <strong className="text-navy-900">{b.managerName || 'Unassigned'}</strong>
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 border border-slate-100 text-center">
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Employees</p>
                    <p className="text-sm font-bold text-navy-900 mt-0.5">{b.employeeCount}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Leads</p>
                    <p className="text-sm font-bold text-navy-900 mt-0.5">{b.leadCount}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase">Conv. Rate</p>
                    <p className="text-sm font-bold text-emerald-600 mt-0.5">{b.conversionRate}%</p>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`/branches/${b._id}`)}
                  className="enterprise-btn-secondary py-1.5 px-3 text-xs flex-1"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Branch Profile
                </button>
                {isSuperAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => openEdit(b)}
                      className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                      title="Edit branch"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(b)}
                      className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                      title="Delete branch"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Branch (${editing.code})` : 'Create New Branch'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Branch Name *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="enterprise-input"
                placeholder="Hyderabad Innovation Hub"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Branch Code *</label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                className="enterprise-input"
                placeholder="HYD-HUB"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">City *</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="enterprise-input"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">State</label>
              <input
                type="text"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="enterprise-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="enterprise-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Branch Manager</label>
              <input
                type="text"
                value={form.managerName}
                onChange={(e) => setForm({ ...form, managerName: e.target.value })}
                className="enterprise-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="enterprise-select"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Branch Phone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="enterprise-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Monthly Lead Target</label>
              <input
                type="number"
                value={form.monthlyLeadTarget}
                onChange={(e) => setForm({ ...form, monthlyLeadTarget: e.target.value })}
                className="enterprise-input"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="enterprise-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="enterprise-btn-primary">
              {saving ? 'Saving...' : editing ? 'Update Branch' : 'Create Branch'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Branch"
        message={`Are you sure you want to delete "${deleteTarget?.name}" (${deleteTarget?.code})? Branches with active employees cannot be deleted.`}
        confirmLabel="Delete Branch"
      />
    </div>
  );
};
