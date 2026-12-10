import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Users,
  UserCheck,
  Target,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  TrendingUp,
  CalendarClock,
  AlertCircle,
  Clock,
  Award,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
  AreaChart,
  Area,
} from 'recharts';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatCard } from '../components/ui/StatCard';
import { Badge } from '../components/ui/Badge';
import { SkeletonCard } from '../components/ui/Feedback';

const PIE_COLORS = ['#3B82F6', '#6366F1', '#8B5CF6', '#F59E0B', '#10B981', '#94A3B8', '#EF4444'];

export const DashboardPage = () => {
  const { user, selectedBranchId, socket } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const params = selectedBranchId && selectedBranchId !== 'all' ? `?branchId=${selectedBranchId}` : '';
      const res = await api.get(`/analytics/dashboard${params}`);
      setData(res.data.data);
    } catch {
      // handled by axios interceptor
    } finally {
      setLoading(false);
    }
  }, [selectedBranchId]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    if (!socket) return undefined;
    const onAvail = (payload) => {
      setData((prev) => {
        if (!prev?.widgets?.liveAvailability) return prev;
        return {
          ...prev,
          widgets: {
            ...prev.widgets,
            liveAvailability: prev.widgets.liveAvailability.map((e) =>
              String(e.userId) === String(payload.userId)
                ? { ...e, availabilityStatus: payload.availabilityStatus }
                : e
            ),
          },
        };
      });
    };
    socket.on('employee:availability', onAvail);
    return () => socket.off('employee:availability', onAvail);
  }, [socket]);

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </div>
    );
  }

  const { kpis, charts, widgets } = data;
  const isSuperAdmin = user?.role === 'super_admin';
  const isEmployee = user?.role === 'employee';

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900">
            {isSuperAdmin
              ? 'Organization Command Dashboard'
              : user?.role === 'branch_admin'
                ? `${user?.branchId?.name || 'Branch'} Operations Dashboard`
                : user?.role === 'team_leader'
                  ? 'Team Leader Performance Hub'
                  : 'My Telecalling Workspace'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live database metrics & analytics • Seeded demonstration records clearly tagged
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button type="button" onClick={() => navigate('/call-center')} className="enterprise-btn-primary">
            <PhoneCall className="w-4 h-4" />
            Open Call Center
          </button>
          <button type="button" onClick={() => navigate('/leads')} className="enterprise-btn-secondary">
            View Leads
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {isSuperAdmin && (
          <StatCard title="Total Branches" value={kpis.totalBranches} subtitle="Active regions" icon={Building2} accent="navy" />
        )}
        {!isEmployee && (
          <StatCard title="Active Employees" value={kpis.totalEmployees} subtitle="Telecalling agents" icon={Users} accent="blue" />
        )}
        <StatCard title="Total Customers" value={kpis.totalCustomers} subtitle="360° CRM profiles" icon={UserCheck} accent="violet" />
        <StatCard title="Total Leads" value={kpis.totalLeads} subtitle={`${kpis.convertedLeads} converted`} icon={Target} accent="blue" />
        <StatCard
          title="Calls Today / Total"
          value={`${kpis.callsTodayActual} / ${kpis.totalCallsAllTime}`}
          subtitle="Central telephony line"
          icon={PhoneCall}
          accent="emerald"
        />
        <StatCard title="Answered Calls" value={kpis.answeredCalls} subtitle="Connected & completed" icon={PhoneIncoming} accent="emerald" />
        <StatCard title="Missed Calls" value={kpis.missedCalls} subtitle="Requires callback" icon={PhoneMissed} accent="rose" />
        <StatCard title="Conversion Rate" value={`${kpis.conversionRate}%`} subtitle="Lead to customer" icon={TrendingUp} accent="violet" />
        <StatCard
          title="Pending Follow-ups"
          value={kpis.pendingFollowUps}
          subtitle={`${kpis.overdueFollowUps} overdue`}
          icon={CalendarClock}
          accent={kpis.overdueFollowUps > 0 ? 'rose' : 'amber'}
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="enterprise-card p-5 lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-navy-900">Daily Incoming vs Outgoing Calls</h3>
              <p className="text-xs text-slate-500">Last 7 days call volume across central numbers</p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.dailyCalls}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="outgoing" name="Outgoing" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="incoming" name="Incoming" fill="#7C3AED" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="enterprise-card p-5 lg:col-span-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-navy-900">Lead Status Distribution</h3>
            <p className="text-xs text-slate-500">Pipeline breakdown across CRM stages</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.leadStatusDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={88}
                  paddingAngle={3}
                >
                  {charts.leadStatusDistribution.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {isSuperAdmin && charts.branchPerformance?.length > 0 && (
          <div className="enterprise-card p-5 lg:col-span-6">
            <div className="mb-4">
              <h3 className="text-sm font-semibold text-navy-900">Branch-wise Performance Comparison</h3>
              <p className="text-xs text-slate-500">Leads, conversions & total calls per branch</p>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.branchPerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="leads" name="Leads" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="calls" name="Calls" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="converted" name="Converted" fill="#10B981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        <div className={`enterprise-card p-5 ${isSuperAdmin ? 'lg:col-span-6' : 'lg:col-span-7'}`}>
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-navy-900">Monthly Lead Conversion Trend</h3>
            <p className="text-xs text-slate-500">Total leads acquired vs converted (last 6 months)</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.monthlyConversion}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="totalLeads" name="Total Leads" stroke="#2563EB" fill="#DBEAFE" />
                <Area type="monotone" dataKey="converted" name="Converted" stroke="#10B981" fill="#D1FAE5" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={`enterprise-card p-5 ${isSuperAdmin ? 'lg:col-span-12' : 'lg:col-span-5'}`}>
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-navy-900">Call Duration Trends (Avg Seconds)</h3>
            <p className="text-xs text-slate-500">Average connected call duration over the last 7 days</p>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.dailyCalls}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Line type="monotone" dataKey="avgDuration" name="Avg Duration (s)" stroke="#7C3AED" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Operational Widgets Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Top Performing Employees / Branches */}
        <div className="enterprise-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-navy-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-electric-600" />
              Top Performing Agents
            </h3>
          </div>
          <div className="space-y-3">
            {widgets.topEmployees.map((emp) => (
              <div key={emp._id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-navy-900 truncate">{emp.fullName}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    Ext {emp.extension} • {emp.branchName}
                  </p>
                </div>
                <div className="text-right flex-shrink-0 ml-2">
                  <p className="text-xs font-bold text-emerald-600">{emp.converted} Conv</p>
                  <p className="text-[11px] text-slate-500">{emp.calls} calls</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Missed Calls & Overdue Follow-ups */}
        <div className="enterprise-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-navy-900 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600" />
              Alerts: Missed Calls & Overdue
            </h3>
          </div>
          <div className="space-y-2.5">
            {widgets.missedCallAlerts.slice(0, 3).map((c) => (
              <div key={c._id} className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-100 flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-rose-900 truncate">Missed: {c.customerName}</p>
                  <p className="text-[11px] text-rose-700">{c.customerPhone}</p>
                </div>
                <Badge label="missed" />
              </div>
            ))}
            {widgets.overdueFollowUps.slice(0, 3).map((fu) => (
              <div key={fu._id} className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-100 flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-amber-900 truncate">{fu.title}</p>
                  <p className="text-[11px] text-amber-700">
                    Due: {new Date(fu.scheduledAt).toLocaleDateString()}
                  </p>
                </div>
                <Badge label="overdue" />
              </div>
            ))}
            {widgets.missedCallAlerts.length === 0 && widgets.overdueFollowUps.length === 0 && (
              <p className="text-xs text-slate-500 py-6 text-center">No urgent alerts right now.</p>
            )}
          </div>
        </div>

        {/* Live Availability & Recent Activity */}
        <div className="enterprise-card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-navy-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-violet-600" />
              Live Agent Availability
            </h3>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {widgets.liveAvailability.slice(0, 8).map((emp) => (
              <div key={emp._id} className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-0">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-navy-900 truncate">{emp.fullName}</p>
                  <p className="text-[11px] text-slate-400">Ext {emp.extension} • {emp.branchName}</p>
                </div>
                <Badge label={emp.availabilityStatus.replace('_', ' ')} variant={emp.availabilityStatus} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Activities */}
      <div className="enterprise-card p-5">
        <h3 className="text-sm font-semibold text-navy-900 mb-3">Recent Organization Activity</h3>
        <div className="divide-y divide-slate-100">
          {widgets.recentActivities.map((act) => (
            <div key={act._id} className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs">
              <div>
                <span className="font-semibold text-navy-900">{act.actorName}</span>{' '}
                <span className="text-slate-600">— {act.description}</span>
              </div>
              <span className="text-[11px] text-slate-400">
                {new Date(act.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
