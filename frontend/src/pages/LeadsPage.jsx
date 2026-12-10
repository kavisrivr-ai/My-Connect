import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import toast from 'react-hot-toast';
import {
  Target,
  Plus,
  Search,
  Upload,
  Download,
  LayoutGrid,
  List,
  PhoneCall,
  UserPlus,
  Trash2,
  Edit3,
  Eye,
  Sparkles,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCall } from '../context/CallContext';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { TableSkeleton, EmptyState, Pagination } from '../components/ui/Feedback';

const LEAD_STATUSES = ['New', 'Contacted', 'Interested', 'Qualified', 'Converted', 'Not Interested', 'Lost'];
const SOURCES = ['Website', 'Referral', 'Cold Call', 'LinkedIn', 'Campaign', 'Walk-in', 'CSV Import'];

const EMPTY_LEAD = {
  customerName: '',
  phone: '',
  email: '',
  company: '',
  location: '',
  source: 'Website',
  priority: 'Medium',
  status: 'New',
  estimatedValue: 45000,
  assignedEmployeeId: '',
  branchId: '',
  notes: '',
};

export const LeadsPage = () => {
  const { user, selectedBranchId } = useAuth();
  const { startOutgoingCall } = useCall();
  const navigate = useNavigate();

  const [leads, setLeads] = useState([]);
  const [branches, setBranches] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('table'); // 'table' | 'kanban'
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkAssignee, setBulkAssignee] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_LEAD);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const canManage = user?.role !== 'employee';
  const canImportOrDelete = user?.role === 'super_admin' || user?.role === 'branch_admin';

  const loadData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedBranchId && selectedBranchId !== 'all') params.append('branchId', selectedBranchId);
      if (statusFilter !== 'all') params.append('status', statusFilter);
      if (priorityFilter !== 'all') params.append('priority', priorityFilter);
      if (search.trim()) params.append('search', search.trim());

      const requests = [api.get(`/leads?${params.toString()}`), api.get('/branches')];
      if (canManage) requests.push(api.get('/users'));

      const [leadsRes, brRes, usersRes] = await Promise.all(requests);
      setLeads(leadsRes.data.data || []);
      setBranches(brRes.data.data || []);
      if (usersRes) setUsers(usersRes.data.data || []);
      setPage(1);
    } catch {
      toast.error('Failed to load leads');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedBranchId, statusFilter, priorityFilter]);

  const paginatedLeads = useMemo(() => {
    const start = (page - 1) * pageSize;
    return leads.slice(start, start + pageSize);
  }, [leads, page]);

  const totalPages = Math.max(1, Math.ceil(leads.length / pageSize));

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_LEAD,
      branchId: user?.role === 'super_admin' ? branches[0]?._id || '' : user?.branchId?._id || '',
      assignedEmployeeId: user?.role === 'employee' ? user._id : '',
    });
    setModalOpen(true);
  };

  const openEdit = (lead) => {
    setEditing(lead);
    setForm({
      customerName: lead.customerName,
      phone: lead.phone,
      email: lead.email || '',
      company: lead.company || '',
      location: lead.location || '',
      source: lead.source || 'Website',
      priority: lead.priority || 'Medium',
      status: lead.status || 'New',
      estimatedValue: lead.estimatedValue || 25000,
      assignedEmployeeId: lead.assignedEmployeeId?._id || '',
      branchId: lead.branchId?._id || '',
      notes: lead.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/leads/${editing._id}`, form);
        toast.success('Lead updated');
      } else {
        await api.post('/leads', form);
        toast.success('Lead created');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save lead');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (leadId, newStatus) => {
    try {
      await api.put(`/leads/${leadId}`, { status: newStatus });
      toast.success(`Lead moved to ${newStatus}`);
      setLeads((prev) => prev.map((l) => (l._id === leadId ? { ...l, status: newStatus } : l)));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Status update failed');
    }
  };

  const handleBulkAssign = async () => {
    if (!selectedIds.length || !bulkAssignee) {
      toast.error('Select leads and an employee first');
      return;
    }
    try {
      const res = await api.post('/leads/bulk-assign', {
        leadIds: selectedIds,
        assignedEmployeeId: bulkAssignee,
      });
      toast.success(res.data.message);
      setSelectedIds([]);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Bulk assign failed');
    }
  };

  const handleImport = async (e) => {
    e.preventDefault();
    if (!importFile) {
      toast.error('Please select a CSV or Excel file');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('file', importFile);
      if (selectedBranchId && selectedBranchId !== 'all') {
        fd.append('branchId', selectedBranchId);
      } else if (branches[0]?._id) {
        fd.append('branchId', branches[0]._id);
      }
      const res = await api.post('/leads/import', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(res.data.message);
      setImportModalOpen(false);
      setImportFile(null);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Import failed');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const rows = leads.map((l) => ({
      'Lead ID': l.leadId,
      'Customer Name': l.customerName,
      Phone: l.phone,
      Email: l.email,
      Company: l.company,
      Location: l.location,
      Source: l.source,
      Priority: l.priority,
      Status: l.status,
      'AI Score': l.aiScore,
      'Assigned To': l.assignedEmployeeId?.name || 'Unassigned',
      Branch: l.branchId?.name || '',
      'Created Date': new Date(l.createdAt).toLocaleDateString(),
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'MY_CONNECT_Leads');
    XLSX.writeFile(wb, `MY_CONNECT_Leads_${new Date().toISOString().slice(0, 10)}.xlsx`);
    toast.success('Exported leads to Excel (.xlsx)');
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await api.delete(`/leads/${deleteTarget._id}`);
      toast.success('Lead deleted');
      setDeleteTarget(null);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    } finally {
      setSaving(false);
    }
  };

  const handleCallLead = async (lead) => {
    const call = await startOutgoingCall({
      customerPhone: lead.phone,
      customerName: lead.customerName,
      leadId: lead._id,
      customerId: lead.customerId?._id || lead.customerId,
    });
    if (call) navigate('/call-center');
  };

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900">CRM & Lead Pipeline</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track leads, AI priority scores, bulk assignments, CSV/Excel imports, and one-click calling
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
                viewMode === 'table' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
                viewMode === 'kanban' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Kanban
            </button>
          </div>

          {canImportOrDelete && (
            <button type="button" onClick={() => setImportModalOpen(true)} className="enterprise-btn-secondary">
              <Upload className="w-4 h-4" />
              Import CSV/Excel
            </button>
          )}
          <button type="button" onClick={handleExport} className="enterprise-btn-secondary">
            <Download className="w-4 h-4" />
            Export
          </button>
          <button type="button" onClick={openCreate} className="enterprise-btn-primary">
            <Plus className="w-4 h-4" />
            New Lead
          </button>
        </div>
      </div>

      {/* Filters + Bulk Action */}
      <div className="enterprise-card p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadData()}
              placeholder="Search lead ID, customer name, company, phone..."
              className="enterprise-input pl-9"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="enterprise-select md:w-44"
          >
            <option value="all">All Statuses</option>
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="enterprise-select md:w-40"
          >
            <option value="all">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
          <button type="button" onClick={loadData} className="enterprise-btn-secondary">
            Filter
          </button>
        </div>

        {canManage && selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 bg-blue-50/70 -mx-4 -mb-4 px-4 py-3 rounded-b-xl">
            <span className="text-xs font-semibold text-blue-900">
              {selectedIds.length} lead(s) selected for assignment
            </span>
            <div className="flex items-center gap-2">
              <select
                value={bulkAssignee}
                onChange={(e) => setBulkAssignee(e.target.value)}
                className="enterprise-select w-52 text-xs py-1.5"
              >
                <option value="">Select Employee...</option>
                {users.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name} ({u.role.replace('_', ' ')})
                  </option>
                ))}
              </select>
              <button type="button" onClick={handleBulkAssign} className="enterprise-btn-primary py-1.5 px-3 text-xs">
                <UserPlus className="w-3.5 h-3.5" />
                Assign Selected
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Content */}
      {loading ? (
        <TableSkeleton rows={6} />
      ) : leads.length === 0 ? (
        <EmptyState icon={Target} title="No leads found" description="Create a lead or import a spreadsheet to populate your CRM pipeline." />
      ) : viewMode === 'table' ? (
        <div className="enterprise-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {canManage && <th className="px-3 py-3 w-8" />}
                  <th className="px-4 py-3">Lead & Customer</th>
                  <th className="px-4 py-3">Company / Source</th>
                  <th className="px-4 py-3">Assigned To</th>
                  <th className="px-4 py-3">AI Score</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {paginatedLeads.map((l) => (
                  <tr key={l._id} className="hover:bg-slate-50/70">
                    {canManage && (
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(l._id)}
                          onChange={() => toggleSelect(l._id)}
                          className="rounded border-slate-300 text-electric-600"
                        />
                      </td>
                    )}
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => navigate(`/leads/${l._id}`)}
                        className="font-semibold text-navy-900 hover:text-electric-600 text-left"
                      >
                        {l.customerName}
                      </button>
                      <div className="text-slate-500">
                        {l.leadId} • {l.phone}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-700">{l.company || '—'}</div>
                      <div className="text-slate-400">
                        {l.source} • {l.branchId?.code}
                      </div>
                    </td>
                    <td className="px-4 py-3">{l.assignedEmployeeId?.name || 'Unassigned'}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1 font-bold text-violet-700">
                        <Sparkles className="w-3 h-3" />
                        {l.aiScore}/100
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge label={l.priority} />
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={l.status}
                        onChange={(e) => handleStatusChange(l._id, e.target.value)}
                        className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-navy-900"
                      >
                        {LEAD_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => handleCallLead(l)}
                        className="p-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                        title="Call customer"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/leads/${l._id}`)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                        title="Lead details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(l)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                        title="Edit lead"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {canImportOrDelete && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(l)}
                          className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50"
                          title="Delete lead"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </div>
      ) : (
        /* Kanban Board View */
        <div className="flex gap-4 overflow-x-auto pb-4">
          {LEAD_STATUSES.map((status) => {
            const colLeads = leads.filter((l) => l.status === status);
            return (
              <div key={status} className="w-72 flex-shrink-0 rounded-2xl bg-slate-100/80 border border-slate-200/80 p-3">
                <div className="flex items-center justify-between mb-3 px-1">
                  <Badge label={status} />
                  <span className="text-xs font-bold text-slate-500">{colLeads.length}</span>
                </div>
                <div className="space-y-2.5 max-h-[65vh] overflow-y-auto pr-1">
                  {colLeads.map((l) => (
                    <div key={l._id} className="enterprise-card p-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => navigate(`/leads/${l._id}`)}
                          className="text-xs font-bold text-navy-900 hover:text-electric-600 text-left"
                        >
                          {l.customerName}
                        </button>
                        <Badge label={l.priority} />
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {l.company || l.phone} • AI {l.aiScore}/100
                      </p>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                        <select
                          value={l.status}
                          onChange={(e) => handleStatusChange(l._id, e.target.value)}
                          className="text-[11px] rounded border border-slate-200 px-1.5 py-0.5 bg-slate-50"
                        >
                          {LEAD_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleCallLead(l)}
                          className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          title="Call now"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {colLeads.length === 0 && (
                    <p className="text-center text-[11px] text-slate-400 py-6">No leads in {status}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create/Edit Lead Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Lead ${editing.leadId}` : 'Create New Lead'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Name *</label>
              <input
                type="text"
                value={form.customerName}
                onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                className="enterprise-input"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number *</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="enterprise-input"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="enterprise-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Company</label>
              <input
                type="text"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                className="enterprise-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Location</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="enterprise-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Source</label>
              <select
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value })}
                className="enterprise-select"
              >
                {SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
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
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="enterprise-select"
              >
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Branch</label>
              <select
                value={form.branchId}
                onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                className="enterprise-select"
                disabled={user?.role !== 'super_admin'}
              >
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            {canManage && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Assign Employee</label>
                <select
                  value={form.assignedEmployeeId}
                  onChange={(e) => setForm({ ...form, assignedEmployeeId: e.target.value })}
                  className="enterprise-select"
                >
                  <option value="">Unassigned</option>
                  {users.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name} ({u.role.replace('_', ' ')})
                    </option>
                  ))}
                </select>
              </div>
            )}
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

          <div className="pt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="enterprise-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="enterprise-btn-primary">
              {saving ? 'Saving...' : editing ? 'Update Lead' : 'Create Lead'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Import Modal */}
      <Modal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        title="Import Leads from CSV / Excel"
        subtitle="Columns supported: customerName, phone, email, company, location, priority"
      >
        <form onSubmit={handleImport} className="space-y-4">
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={(e) => setImportFile(e.target.files?.[0] || null)}
            className="block w-full text-xs text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-electric-50 file:text-electric-700 file:font-semibold hover:file:bg-electric-100"
            required
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setImportModalOpen(false)} className="enterprise-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="enterprise-btn-primary">
              {saving ? 'Importing...' : 'Upload & Import'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={saving}
        title="Delete Lead"
        message={`Delete lead ${deleteTarget?.leadId} (${deleteTarget?.customerName})? This action cannot be undone.`}
        confirmLabel="Delete Lead"
      />
    </div>
  );
};
