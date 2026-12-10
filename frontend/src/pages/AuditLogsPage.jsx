import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { ShieldCheck } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { TableSkeleton, EmptyState } from '../components/ui/Feedback';

export const AuditLogsPage = () => {
  const { selectedBranchId } = useAuth();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionFilter, setActionFilter] = useState('all');

  const loadLogs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedBranchId && selectedBranchId !== 'all') params.append('branchId', selectedBranchId);
      if (actionFilter !== 'all') params.append('action', actionFilter);
      const res = await api.get(`/audit-logs?${params.toString()}`);
      setLogs(res.data.data || []);
    } catch {
      toast.error('Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [selectedBranchId, actionFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900">Security & Audit Logs</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Immutable trail of logins, branch/employee creation, lead changes, dispositions, and recording access
          </p>
        </div>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="enterprise-select sm:w-56 text-xs"
        >
          <option value="all">All Event Types</option>
          <option value="USER_LOGIN">User Logins</option>
          <option value="BRANCH_CREATED">Branch Created</option>
          <option value="EMPLOYEE_CREATED">Employee Created</option>
          <option value="LEAD_CREATED">Lead Created</option>
          <option value="LEAD_STATUS_CHANGED">Lead Status Changed</option>
          <option value="CALL_DISPOSITION">Call Dispositions</option>
          <option value="RECORDING_ACCESSED">Recording Access</option>
          <option value="PERMISSION_CHANGED">Permission Changes</option>
          <option value="TELEPHONY_CONFIG_UPDATED">Telephony Config</option>
        </select>
      </div>

      {loading ? (
        <TableSkeleton />
      ) : logs.length === 0 ? (
        <EmptyState icon={ShieldCheck} title="No audit events found" description="System activity will appear here." />
      ) : (
        <div className="enterprise-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="font-semibold text-navy-900">{log.actorName}</span>{' '}
                      <span className="text-slate-400 capitalize">({log.actorRole?.replace('_', ' ')})</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[11px] font-semibold text-navy-900">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">{log.branchId?.name || 'Organization'}</td>
                    <td className="px-4 py-2.5 text-slate-700">{log.description}</td>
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
