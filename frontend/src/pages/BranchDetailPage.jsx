import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Building2, Users, Target, PhoneCall, TrendingUp, MapPin } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { StatCard } from '../components/ui/StatCard';
import { Badge } from '../components/ui/Badge';
import { TableSkeleton } from '../components/ui/Feedback';

export const BranchDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [branch, setBranch] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/branches/${id}`)
      .then((res) => setBranch(res.data.data))
      .catch((err) => toast.error(err.response?.data?.message || 'Unable to load branch profile'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <TableSkeleton rows={6} />;
  if (!branch) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => navigate('/branches')} className="enterprise-btn-secondary py-1.5 px-3">
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-navy-900">{branch.name}</h1>
            <Badge label={branch.status} />
          </div>
          <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
            <MapPin className="w-3.5 h-3.5" />
            {branch.location?.address ? `${branch.location.address}, ` : ''}
            {branch.location?.city}, {branch.location?.state} • Manager: {branch.managerName}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Branch Employees" value={branch.metrics.employeeCount} subtitle={`${branch.metrics.teamCount} teams`} icon={Users} accent="blue" />
        <StatCard title="Branch Leads" value={branch.metrics.totalLeads} subtitle={`${branch.metrics.convertedLeads} converted`} icon={Target} accent="violet" />
        <StatCard title="Conversion Rate" value={`${branch.metrics.conversionRate}%`} subtitle="Branch efficiency" icon={TrendingUp} accent="emerald" />
        <StatCard title="Branch Calls" value={branch.metrics.totalCalls} subtitle={`${branch.metrics.answeredCalls} answered • ${branch.metrics.missedCalls} missed`} icon={PhoneCall} accent="navy" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="enterprise-card p-5">
          <h3 className="text-sm font-semibold text-navy-900 mb-3">Assigned Branch Personnel</h3>
          <div className="divide-y divide-slate-100">
            {branch.employees.map((emp) => (
              <div key={emp._id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold text-navy-900">{emp.fullName}</p>
                  <p className="text-slate-500">
                    {emp.employeeId} • Ext {emp.extension} • {emp.role.replace('_', ' ')}
                  </p>
                </div>
                <Badge label={emp.availabilityStatus.replace('_', ' ')} variant={emp.availabilityStatus} />
              </div>
            ))}
          </div>
        </div>

        <div className="enterprise-card p-5">
          <h3 className="text-sm font-semibold text-navy-900 mb-3">Recent Branch Leads</h3>
          <div className="divide-y divide-slate-100">
            {branch.recentLeads.map((l) => (
              <div
                key={l._id}
                onClick={() => navigate(`/leads/${l._id}`)}
                className="py-2.5 flex items-center justify-between text-xs cursor-pointer hover:bg-slate-50 px-2 rounded-lg"
              >
                <div>
                  <p className="font-semibold text-navy-900">{l.customerName}</p>
                  <p className="text-slate-500">
                    {l.leadId} • {l.company || l.phone}
                  </p>
                </div>
                <Badge label={l.status} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
