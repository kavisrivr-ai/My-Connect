import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { UsersRound, Plus } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { TableSkeleton, EmptyState } from '../components/ui/Feedback';

export const TeamsPage = () => {
  const { user, selectedBranchId } = useAuth();
  const [teams, setTeams] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', code: '', branchId: '', description: '' });
  const [saving, setSaving] = useState(false);

  const canCreate = user?.role === 'super_admin' || user?.role === 'branch_admin';

  const loadTeams = async () => {
    setLoading(true);
    try {
      const q = selectedBranchId && selectedBranchId !== 'all' ? `?branchId=${selectedBranchId}` : '';
      const [tmRes, brRes] = await Promise.all([api.get(`/teams${q}`), api.get('/branches')]);
      setTeams(tmRes.data.data || []);
      setBranches(brRes.data.data || []);
    } catch {
      toast.error('Failed to load teams');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTeams();
  }, [selectedBranchId]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/teams', form);
      toast.success('Team created');
      setModalOpen(false);
      loadTeams();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create team');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900">Teams & Squads</h1>
          <p className="text-xs text-slate-500 mt-0.5">Branch-scoped telecalling teams & team leaders</p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => {
              setForm({
                name: '',
                code: '',
                branchId: user?.role === 'super_admin' ? branches[0]?._id || '' : user?.branchId?._id || '',
                description: '',
              });
              setModalOpen(true);
            }}
            className="enterprise-btn-primary"
          >
            <Plus className="w-4 h-4" />
            Create Team
          </button>
        )}
      </div>

      {loading ? (
        <TableSkeleton />
      ) : teams.length === 0 ? (
        <EmptyState icon={UsersRound} title="No teams found" description="Create a team to organize branch callers." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {teams.map((t) => (
            <div key={t._id} className="enterprise-card p-5">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-electric-600">{t.code}</span>
                  <h3 className="text-base font-bold text-navy-900 mt-0.5">{t.name}</h3>
                </div>
                <Badge label={t.status} />
              </div>
              <p className="text-xs text-slate-500 mt-2">{t.description || 'Enterprise telecalling team'}</p>
              <div className="mt-4 pt-3 border-t border-slate-100 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Branch:</span>
                  <span className="font-medium text-navy-900">{t.branchId?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Team Leader:</span>
                  <span className="font-medium text-navy-900">{t.teamLeaderId?.name || 'Unassigned'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Members / Leads:</span>
                  <span className="font-semibold text-electric-600">
                    {t.memberCount} agents • {t.leadCount} leads
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Create New Team">
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Team Name *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="enterprise-input"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Team Code *</label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                className="enterprise-input"
                placeholder="TEAM-MUM-B"
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Branch *</label>
            <select
              value={form.branchId}
              onChange={(e) => setForm({ ...form, branchId: e.target.value })}
              className="enterprise-select"
              disabled={user?.role !== 'super_admin'}
              required
            >
              {branches.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="enterprise-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="enterprise-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="enterprise-btn-primary">
              {saving ? 'Creating...' : 'Create Team'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
