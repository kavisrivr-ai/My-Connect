import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Sparkles, RefreshCw, AlertCircle, TrendingUp, Info } from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/ui/Badge';
import { TableSkeleton } from '../components/ui/Feedback';

const SENTIMENT_COLORS = ['#10B981', '#64748B', '#EF4444'];

export const SmartInsightsPage = () => {
  const { selectedBranchId } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rescoring, setRescoring] = useState(false);

  const loadInsights = async () => {
    setLoading(true);
    try {
      const q = selectedBranchId && selectedBranchId !== 'all' ? `?branchId=${selectedBranchId}` : '';
      const res = await api.get(`/ai/insights${q}`);
      setData(res.data.data);
    } catch {
      toast.error('Failed to load smart insights');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInsights();
  }, [selectedBranchId]);

  const handleRescore = async () => {
    setRescoring(true);
    try {
      const res = await api.post('/ai/rescore');
      toast.success(res.data.message);
      loadInsights();
    } catch {
      toast.error('Rescore failed');
    } finally {
      setRescoring(false);
    }
  };

  if (loading || !data) return <TableSkeleton rows={6} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-violet-600" />
            Smart Insights & Lead Scoring
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Priority scoring, follow-up alerts, employee coaching insights, and customer sentiment analytics
          </p>
        </div>
        <button type="button" onClick={handleRescore} disabled={rescoring} className="enterprise-btn-secondary">
          <RefreshCw className={`w-4 h-4 ${rescoring ? 'animate-spin' : ''}`} />
          Recalculate Lead Scores
        </button>
      </div>

      {/* Transparency Banner */}
      <div className="rounded-xl bg-violet-50 border border-violet-200 px-4 py-3 flex items-start gap-3 text-xs text-violet-900">
        <Info className="w-4 h-4 text-violet-600 flex-shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold">Engine Mode: {data.engineInfo.mode}</span> — {data.engineInfo.notice}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* A. Lead Scoring Table */}
        <div className="enterprise-card p-5 lg:col-span-8">
          <h3 className="text-sm font-semibold text-navy-900 mb-3">A. Smart Lead Priority Ranking</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="py-2 pr-3">Lead</th>
                  <th className="py-2 pr-3">Score</th>
                  <th className="py-2 pr-3">Priority</th>
                  <th className="py-2 pr-3">Score Reason</th>
                  <th className="py-2">Recommended Next Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.leadScoring.slice(0, 10).map((l) => (
                  <tr
                    key={l._id}
                    onClick={() => navigate(`/leads/${l._id}`)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-navy-900">{l.customerName}</div>
                      <div className="text-slate-400">{l.company || l.leadId}</div>
                    </td>
                    <td className="py-2.5 pr-3 font-bold text-violet-700">{l.aiScore}/100</td>
                    <td className="py-2.5 pr-3">
                      <Badge label={l.aiPriority} />
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600 max-w-[200px]">{l.aiReason}</td>
                    <td className="py-2.5 text-electric-700 font-medium">{l.aiNextAction}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* D. Customer Sentiment Distribution */}
        <div className="enterprise-card p-5 lg:col-span-4">
          <h3 className="text-sm font-semibold text-navy-900 mb-2">D. Customer Sentiment Breakdown</h3>
          <p className="text-xs text-slate-500 mb-3">Recorded across customer notes & call dispositions</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.sentimentDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                >
                  {data.sentimentDistribution.map((entry, idx) => (
                    <Cell key={entry.name} fill={SENTIMENT_COLORS[idx % SENTIMENT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* B. Smart Follow-up Recommendations + C. Employee Performance Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="enterprise-card p-5">
          <h3 className="text-sm font-semibold text-navy-900 mb-3 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600" />
            B. Smart Follow-up Recommendations
          </h3>
          <div className="space-y-3">
            {data.followUpRecommendations.map((item) => (
              <div
                key={item._id}
                onClick={() => navigate(`/leads/${item._id}`)}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 hover:border-electric-400 cursor-pointer text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-navy-900">{item.customerName}</span>
                  <Badge label={item.aiPriority} />
                </div>
                <p className="text-rose-700 font-medium mt-1">{item.urgencyReason}</p>
                <p className="text-slate-600 mt-0.5">Action: {item.recommendedAction}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="enterprise-card p-5">
          <h3 className="text-sm font-semibold text-navy-900 mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-electric-600" />
            C. Employee Performance Insights
          </h3>
          <div className="space-y-3">
            {data.employeeInsights.slice(0, 8).map((emp) => (
              <div key={emp._id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-navy-900">
                    {emp.fullName} ({emp.branchName})
                  </span>
                  <span className="font-semibold text-emerald-600">{emp.conversionRate}% conv</span>
                </div>
                <p className="text-slate-500 mt-0.5">
                  {emp.totalCalls} calls • {emp.answerRate}% answer rate • {emp.convertedLeads} conversions
                </p>
                <p className="text-electric-700 font-medium mt-1">{emp.suggestion}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
