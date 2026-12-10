import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, PhoneCall, Sparkles, UserCheck, Clock, Building2 } from 'lucide-react';
import api from '../api/client';
import { useCall } from '../context/CallContext';
import { Badge } from '../components/ui/Badge';
import { TableSkeleton } from '../components/ui/Feedback';

export const LeadDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { startOutgoingCall } = useCall();
  const [lead, setLead] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/leads/${id}`)
      .then((res) => setLead(res.data.data))
      .catch((err) => toast.error(err.response?.data?.message || 'Unable to load lead'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <TableSkeleton rows={5} />;
  if (!lead) return null;

  const handleCall = async () => {
    const call = await startOutgoingCall({
      customerPhone: lead.phone,
      customerName: lead.customerName,
      leadId: lead._id,
      customerId: lead.customerId?._id || lead.customerId,
    });
    if (call) navigate('/call-center');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => navigate('/leads')} className="enterprise-btn-secondary py-1.5 px-3">
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-navy-900">{lead.customerName}</h1>
              <Badge label={lead.status} />
              <Badge label={lead.priority} />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {lead.leadId} • {lead.company || 'Individual'} • {lead.phone}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {lead.customerId?._id && (
            <button
              type="button"
              onClick={() => navigate(`/customers/${lead.customerId._id}`)}
              className="enterprise-btn-secondary"
            >
              <UserCheck className="w-4 h-4" />
              Customer 360°
            </button>
          )}
          <button type="button" onClick={handleCall} className="enterprise-btn-primary">
            <PhoneCall className="w-4 h-4" />
            Call via Central Line
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="enterprise-card p-5 space-y-3 text-xs">
          <h3 className="text-sm font-semibold text-navy-900">Lead Details</h3>
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex justify-between">
              <span className="text-slate-500">Email</span>
              <span className="font-medium text-navy-900">{lead.email || '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Location</span>
              <span className="font-medium text-navy-900">{lead.location || '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Source</span>
              <span className="font-medium text-navy-900">{lead.source}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Branch</span>
              <span className="font-medium text-navy-900 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                {lead.branchId?.name}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Assigned Agent</span>
              <span className="font-medium text-navy-900">{lead.assignedEmployeeId?.name || 'Unassigned'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Sentiment</span>
              <Badge label={lead.sentiment || 'Neutral'} />
            </div>
          </div>
          {lead.notes && (
            <div className="pt-3 border-t border-slate-100">
              <p className="text-slate-500 font-semibold mb-1">Notes</p>
              <p className="text-slate-700 leading-relaxed">{lead.notes}</p>
            </div>
          )}
        </div>

        {/* AI Smart Score Card */}
        <div className="enterprise-card p-5 space-y-3 bg-gradient-to-br from-white to-violet-50/40">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-navy-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-violet-600" />
              Smart Lead Scoring
            </h3>
            <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 text-[10px] font-semibold">
              Rule-Based Engine
            </span>
          </div>
          <div className="flex items-baseline gap-2 pt-2">
            <span className="text-4xl font-extrabold text-navy-900">{lead.aiScore}</span>
            <span className="text-xs text-slate-500">/ 100</span>
            <Badge label={lead.aiPriority} className="ml-auto" />
          </div>
          <div className="pt-2 border-t border-slate-200/70 text-xs space-y-2">
            <div>
              <p className="font-semibold text-slate-700">Score Explanation</p>
              <p className="text-slate-600 mt-0.5">{lead.aiReason}</p>
            </div>
            <div>
              <p className="font-semibold text-electric-700">Recommended Next Action</p>
              <p className="text-navy-900 font-medium mt-0.5">{lead.aiNextAction}</p>
            </div>
          </div>
        </div>

        {/* Activity Timeline */}
        <div className="enterprise-card p-5">
          <h3 className="text-sm font-semibold text-navy-900 mb-4 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-electric-600" />
            Lead Activity Timeline
          </h3>
          <div className="space-y-4 max-h-80 overflow-y-auto pr-1">
            {[...(lead.timeline || [])].reverse().map((item, idx) => (
              <div key={item._id || idx} className="relative pl-4 border-l-2 border-electric-200 text-xs">
                <div className="w-2 h-2 rounded-full bg-electric-600 absolute -left-[5px] top-1" />
                <p className="font-semibold text-navy-900">{item.action.replace(/_/g, ' ')}</p>
                <p className="text-slate-600 mt-0.5">{item.description}</p>
                <p className="text-[10px] text-slate-400 mt-1">
                  {item.performedByName} • {new Date(item.createdAt).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
