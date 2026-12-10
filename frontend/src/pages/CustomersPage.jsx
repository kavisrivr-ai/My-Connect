import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { UserCheck, Search, Eye, PhoneCall } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCall } from '../context/CallContext';
import { Badge } from '../components/ui/Badge';
import { TableSkeleton, EmptyState } from '../components/ui/Feedback';

export const CustomersPage = () => {
  const { selectedBranchId } = useAuth();
  const { startOutgoingCall } = useCall();
  const navigate = useNavigate();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const loadCustomers = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedBranchId && selectedBranchId !== 'all') params.append('branchId', selectedBranchId);
      if (search.trim()) params.append('search', search.trim());
      const res = await api.get(`/customers?${params.toString()}`);
      setCustomers(res.data.data || []);
    } catch {
      toast.error('Failed to load customers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
  }, [selectedBranchId]);

  const handleCall = async (c) => {
    const call = await startOutgoingCall({
      customerPhone: c.phone,
      customerName: c.name,
      customerId: c._id,
    });
    if (call) navigate('/call-center');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-navy-900">Customers 360° Directory</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Unified customer records with duplicate-phone protection, sentiment, and interaction timelines
        </p>
      </div>

      <div className="enterprise-card p-4 flex gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadCustomers()}
            placeholder="Search customer name, code, company, phone..."
            className="enterprise-input pl-9"
          />
        </div>
        <button type="button" onClick={loadCustomers} className="enterprise-btn-secondary">
          Search
        </button>
      </div>

      {loading ? (
        <TableSkeleton />
      ) : customers.length === 0 ? (
        <EmptyState icon={UserCheck} title="No customers found" description="Customers are automatically linked when leads are created." />
      ) : (
        <div className="enterprise-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Company & Location</th>
                  <th className="px-4 py-3">Branch / Owner</th>
                  <th className="px-4 py-3">Sentiment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">360° Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {customers.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => navigate(`/customers/${c._id}`)}
                        className="font-semibold text-navy-900 hover:text-electric-600 text-left"
                      >
                        {c.name}
                      </button>
                      <div className="text-slate-500">
                        {c.customerCode} • {c.phone}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-700">{c.company || '—'}</div>
                      <div className="text-slate-400">{c.location}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div>{c.branchId?.name}</div>
                      <div className="text-slate-400">{c.assignedEmployeeId?.name || 'Unassigned'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge label={c.sentiment} />
                    </td>
                    <td className="px-4 py-3">
                      <Badge label={c.status} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleCall(c)}
                        className="p-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 hover:bg-emerald-100"
                        title="Call customer"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/customers/${c._id}`)}
                        className="enterprise-btn-secondary py-1 px-2.5 text-xs"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Open 360°
                      </button>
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
