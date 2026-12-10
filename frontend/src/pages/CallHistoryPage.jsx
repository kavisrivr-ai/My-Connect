import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { History, Search, PhoneIncoming, PhoneOutgoing } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/ui/Badge';
import { TableSkeleton, EmptyState } from '../components/ui/Feedback';

export const CallHistoryPage = () => {
  const { selectedBranchId } = useAuth();
  const [calls, setCalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [direction, setDirection] = useState('all');
  const [status, setStatus] = useState('all');

  const loadCalls = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedBranchId && selectedBranchId !== 'all') params.append('branchId', selectedBranchId);
      if (direction !== 'all') params.append('direction', direction);
      if (status !== 'all') params.append('status', status);
      if (search.trim()) params.append('search', search.trim());
      const res = await api.get(`/calls?${params.toString()}`);
      setCalls(res.data.data || []);
    } catch {
      toast.error('Failed to load call history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCalls();
  }, [selectedBranchId, direction, status]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-navy-900">Call History & Logs</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Complete incoming & outgoing central telephony log with disposition outcomes
        </p>
      </div>

      <div className="enterprise-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadCalls()}
            placeholder="Search customer, phone, or Call SID..."
            className="enterprise-input pl-9"
          />
        </div>
        <select value={direction} onChange={(e) => setDirection(e.target.value)} className="enterprise-select sm:w-40">
          <option value="all">All Directions</option>
          <option value="outgoing">Outgoing</option>
          <option value="incoming">Incoming</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="enterprise-select sm:w-40">
          <option value="all">All Statuses</option>
          <option value="completed">Completed</option>
          <option value="missed">Missed</option>
          <option value="busy">Busy</option>
          <option value="failed">Failed</option>
        </select>
        <button type="button" onClick={loadCalls} className="enterprise-btn-secondary">
          Filter
        </button>
      </div>

      {loading ? (
        <TableSkeleton />
      ) : calls.length === 0 ? (
        <EmptyState icon={History} title="No call records found" description="Calls placed or received via the Call Center will appear here." />
      ) : (
        <div className="enterprise-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Direction & Call SID</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Agent / Branch</th>
                  <th className="px-4 py-3">Central Line</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Disposition</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {calls.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 font-semibold text-navy-900">
                        {c.direction === 'incoming' ? (
                          <PhoneIncoming className="w-3.5 h-3.5 text-violet-600" />
                        ) : (
                          <PhoneOutgoing className="w-3.5 h-3.5 text-electric-600" />
                        )}
                        <span className="capitalize">{c.direction}</span>
                        {c.isDemoCall && <Badge label="DEMO" variant="demo" />}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">{c.callSid}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-navy-900">{c.customerName}</div>
                      <div className="text-slate-500">{c.customerPhone}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{c.employeeId?.name} (Ext {c.employeeExtension})</div>
                      <div className="text-slate-400">{c.branchId?.name}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600">{c.centralNumber}</td>
                    <td className="px-4 py-3 font-semibold">{c.durationSeconds}s</td>
                    <td className="px-4 py-3">
                      {c.dispositionId ? (
                        <div>
                          <span className="font-semibold text-navy-900">{c.dispositionId.outcome}</span>
                          <div className="text-[11px] text-slate-400 truncate max-w-[180px]">
                            {c.dispositionId.customerResponse}
                          </div>
                        </div>
                      ) : (
                        <span className="text-amber-600 font-medium">Pending</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge label={c.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
