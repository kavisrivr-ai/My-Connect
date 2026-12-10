import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { CalendarClock, Plus, CheckCircle2, Calendar, List, Clock } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { TableSkeleton, EmptyState } from '../components/ui/Feedback';

export const FollowUpsPage = () => {
  const { selectedBranchId } = useAuth();
  const [followUps, setFollowUps] = useState([]);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('all'); // 'all' | 'overdue' | 'today' | 'upcoming' | 'completed'
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'calendar'
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    leadId: '',
    scheduledAt: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
    priority: 'High',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const q = selectedBranchId && selectedBranchId !== 'all' ? `?branchId=${selectedBranchId}` : '';
      const [fuRes, ldRes] = await Promise.all([api.get(`/follow-ups${q}`), api.get(`/leads${q}`)]);
      setFollowUps(fuRes.data.data || []);
      setLeads((ldRes.data.data || []).slice(0, 30));
    } catch {
      toast.error('Failed to load follow-ups');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedBranchId]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/follow-ups', form);
      toast.success('Follow-up scheduled');
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to schedule follow-up');
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = async (id) => {
    try {
      await api.put(`/follow-ups/${id}`, { status: 'completed' });
      toast.success('Follow-up marked completed');
      loadData();
    } catch {
      toast.error('Failed to update follow-up');
    }
  };

  const handleRescheduleTomorrow = async (id) => {
    const nextDay = new Date(Date.now() + 86400000).toISOString();
    try {
      await api.put(`/follow-ups/${id}`, { scheduledAt: nextDay, status: 'rescheduled' });
      toast.success('Rescheduled +24h');
      loadData();
    } catch {
      toast.error('Failed to reschedule');
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const filtered = followUps.filter((f) => {
    if (tab === 'overdue') return f.status === 'overdue';
    if (tab === 'today') return new Date(f.scheduledAt).toISOString().slice(0, 10) === todayStr && f.status !== 'completed';
    if (tab === 'upcoming') return new Date(f.scheduledAt) > new Date() && f.status !== 'completed';
    if (tab === 'completed') return f.status === 'completed';
    return true;
  });

  // Group by date for calendar view
  const groupedByDate = filtered.reduce((acc, item) => {
    const dateKey = new Date(item.scheduledAt).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(item);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900">Follow-up Scheduler</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track overdue alerts, today's callbacks, and upcoming customer meetings
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
                viewMode === 'list' ? 'bg-navy-900 text-white' : 'text-slate-600'
              }`}
            >
              <List className="w-3.5 h-3.5" /> List
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
                viewMode === 'calendar' ? 'bg-navy-900 text-white' : 'text-slate-600'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" /> Calendar
            </button>
          </div>
          <button type="button" onClick={() => setModalOpen(true)} className="enterprise-btn-primary">
            <Plus className="w-4 h-4" />
            New Follow-up
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: `All (${followUps.length})` },
          { id: 'overdue', label: `Overdue (${followUps.filter((f) => f.status === 'overdue').length})` },
          { id: 'today', label: "Today's" },
          { id: 'upcoming', label: 'Upcoming' },
          { id: 'completed', label: 'Completed' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
              tab === t.id
                ? 'bg-electric-600 text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <TableSkeleton />
      ) : filtered.length === 0 ? (
        <EmptyState icon={CalendarClock} title="No follow-ups in this view" description="Schedule a follow-up from here or via Call Disposition." />
      ) : viewMode === 'list' ? (
        <div className="space-y-3">
          {filtered.map((f) => (
            <div
              key={f._id}
              className={`enterprise-card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${
                f.status === 'overdue' ? 'border-rose-300 bg-rose-50/30' : ''
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-navy-900">{f.title}</h3>
                  <Badge label={f.status} />
                  <Badge label={f.priority} />
                </div>
                <p className="text-xs text-slate-600">{f.notes || 'Scheduled customer callback'}</p>
                <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  {new Date(f.scheduledAt).toLocaleString()} • Agent: {f.employeeId?.name}
                </p>
              </div>
              {f.status !== 'completed' && (
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRescheduleTomorrow(f._id)}
                    className="enterprise-btn-secondary py-1.5 px-3 text-xs"
                  >
                    +24h
                  </button>
                  <button
                    type="button"
                    onClick={() => handleComplete(f._id)}
                    className="enterprise-btn-primary py-1.5 px-3 text-xs bg-emerald-600 hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Complete
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(groupedByDate).map(([dateLabel, items]) => (
            <div key={dateLabel} className="enterprise-card p-4 space-y-3">
              <div className="pb-2 border-b border-slate-100 flex items-center justify-between">
                <span className="text-xs font-bold text-navy-900">{dateLabel}</span>
                <span className="text-[11px] text-slate-400">{items.length} tasks</span>
              </div>
              <div className="space-y-2">
                {items.map((f) => (
                  <div key={f._id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-navy-900 truncate">{f.title}</span>
                      <Badge label={f.status} />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      {new Date(f.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} •{' '}
                      {f.employeeId?.name}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Schedule New Follow-up">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Title *</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="enterprise-input"
              placeholder="Pricing proposal callback"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Link Lead</label>
            <select
              value={form.leadId}
              onChange={(e) => setForm({ ...form, leadId: e.target.value })}
              className="enterprise-select"
            >
              <option value="">Select lead (optional)</option>
              {leads.map((l) => (
                <option key={l._id} value={l._id}>
                  {l.customerName} ({l.phone})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date & Time *</label>
              <input
                type="datetime-local"
                value={form.scheduledAt}
                onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                className="enterprise-input"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="enterprise-select"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="enterprise-input"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="enterprise-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="enterprise-btn-primary">
              {saving ? 'Scheduling...' : 'Schedule Follow-up'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
