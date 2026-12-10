import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Disc3, ShieldAlert, Lock, PlayCircle, Search } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { TableSkeleton, EmptyState } from '../components/ui/Feedback';

export const RecordingsPage = () => {
  const { selectedBranchId, canAccessRecordings } = useAuth();
  const [recordings, setRecordings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activePreview, setActivePreview] = useState(null);

  const loadRecordings = async () => {
    if (!canAccessRecordings) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedBranchId && selectedBranchId !== 'all') params.append('branchId', selectedBranchId);
      if (search.trim()) params.append('search', search.trim());
      const res = await api.get(`/recordings?${params.toString()}`);
      setRecordings(res.data.data || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Access denied');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecordings();
  }, [selectedBranchId, canAccessRecordings]);

  const handleOpenRecording = async (callId) => {
    try {
      const res = await api.post(`/recordings/${callId}/access-url`);
      const { accessEndpoint } = res.data.data;
      const token = accessEndpoint.split('/').pop();
      const streamRes = await api.get(`/recordings/stream/${token}`);
      setActivePreview({
        ...streamRes.data.data,
        expiresInSeconds: res.data.data.expiresInSeconds,
      });
      toast.success('Short-lived access URL generated & logged in Audit Logs');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to access recording');
    }
  };

  if (!canAccessRecordings) {
    return (
      <div className="enterprise-card p-10 text-center max-w-lg mx-auto mt-10">
        <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-navy-900">Restricted Module</h2>
        <p className="text-xs text-slate-600 mt-1">
          Only authorized Branch Admins, Super Admins, or explicitly authorized Team Leaders can access call recordings.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900">Authorized Call Recordings</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Protected by short-lived signed access URLs, branch isolation, and automatic audit logging
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-800">
          <Lock className="w-3.5 h-3.5" />
          Every playback request is audited
        </div>
      </div>

      <div className="enterprise-card p-4 flex gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadRecordings()}
            placeholder="Search by customer, phone, or Call SID..."
            className="enterprise-input pl-9"
          />
        </div>
        <button type="button" onClick={loadRecordings} className="enterprise-btn-secondary">
          Search
        </button>
      </div>

      {loading ? (
        <TableSkeleton />
      ) : recordings.length === 0 ? (
        <EmptyState icon={Disc3} title="No recordings available" description="Completed calls with recording enabled appear here." />
      ) : (
        <div className="enterprise-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Call SID & Mode</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Agent & Branch</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Secure Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {recordings.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <span className="font-mono font-semibold text-navy-900">{r.callSid}</span>
                      <div className="mt-0.5">
                        {r.recording?.isDemo ? (
                          <Badge label="DEMO METADATA" variant="demo" />
                        ) : (
                          <Badge label="LIVE RECORDING" variant="active" />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-navy-900">{r.customerName}</div>
                      <div className="text-slate-500">{r.customerPhone}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div>{r.employeeId?.name}</div>
                      <div className="text-slate-400">{r.branchId?.name}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold">{r.durationSeconds}s</td>
                    <td className="px-4 py-3 text-slate-500">{new Date(r.startedAt).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenRecording(r._id)}
                        className="enterprise-btn-primary py-1.5 px-3 text-xs"
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        Inspect Recording
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        isOpen={Boolean(activePreview)}
        onClose={() => setActivePreview(null)}
        title={`Secure Recording Access • ${activePreview?.callSid || ''}`}
        subtitle={`Short-lived signed token (expires in ${activePreview?.expiresInSeconds || 300}s)`}
      >
        {activePreview && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-xl bg-violet-50 border border-violet-200 text-violet-900">
              {activePreview.notice}
            </div>
            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div>
                <span className="text-slate-500">Customer:</span>
                <p className="font-semibold text-navy-900">{activePreview.customerName}</p>
              </div>
              <div>
                <span className="text-slate-500">Agent:</span>
                <p className="font-semibold text-navy-900">{activePreview.agentName}</p>
              </div>
              <div>
                <span className="text-slate-500">Branch:</span>
                <p className="font-semibold text-navy-900">{activePreview.branchName}</p>
              </div>
              <div>
                <span className="text-slate-500">Duration:</span>
                <p className="font-semibold text-navy-900">{activePreview.durationSeconds}s</p>
              </div>
            </div>
            <div>
              <p className="font-semibold text-slate-700 mb-1">Simulated Metadata / Transcript</p>
              <p className="p-3 rounded-xl bg-slate-900 text-slate-200 font-mono leading-relaxed">
                {activePreview.simulatedTranscript}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
