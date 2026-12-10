import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, PhoneCall, Mail, MapPin, Building2, MessageSquarePlus, Clock } from 'lucide-react';
import api from '../api/client';
import { useCall } from '../context/CallContext';
import { Badge } from '../components/ui/Badge';
import { TableSkeleton } from '../components/ui/Feedback';

export const CustomerDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { startOutgoingCall } = useCall();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [noteText, setNoteText] = useState('');
  const [noteSentiment, setNoteSentiment] = useState('Positive');
  const [savingNote, setSavingNote] = useState(false);

  const loadProfile = async () => {
    try {
      const res = await api.get(`/customers/${id}`);
      setProfile(res.data.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to load Customer 360°');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [id]);

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setSavingNote(true);
    try {
      await api.post(`/customers/${id}/notes`, { text: noteText, sentiment: noteSentiment });
      toast.success('Internal interaction note added');
      setNoteText('');
      loadProfile();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add note');
    } finally {
      setSavingNote(false);
    }
  };

  if (loading) return <TableSkeleton rows={6} />;
  if (!profile) return null;

  const { customer, leads, calls, followUps, timeline } = profile;

  const handleCall = async () => {
    const call = await startOutgoingCall({
      customerPhone: customer.phone,
      customerName: customer.name,
      customerId: customer._id,
      leadId: leads[0]?._id,
    });
    if (call) navigate('/call-center');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => navigate('/customers')} className="enterprise-btn-secondary py-1.5 px-3">
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-navy-900">{customer.name}</h1>
              <Badge label={customer.status} />
              <Badge label={customer.sentiment} />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {customer.customerCode} • {customer.company || 'Enterprise Account'}
            </p>
          </div>
        </div>
        <button type="button" onClick={handleCall} className="enterprise-btn-primary">
          <PhoneCall className="w-4 h-4" />
          Call Customer
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Info + Notes */}
        <div className="lg:col-span-4 space-y-5">
          <div className="enterprise-card p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-navy-900">Contact & Ownership</h3>
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <p className="flex items-center gap-2 text-slate-700">
                <PhoneCall className="w-3.5 h-3.5 text-slate-400" />
                {customer.phone}
              </p>
              <p className="flex items-center gap-2 text-slate-700">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                {customer.email || 'No email'}
              </p>
              <p className="flex items-center gap-2 text-slate-700">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {customer.location || 'No location'}
              </p>
              <p className="flex items-center gap-2 text-slate-700">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                {customer.branchId?.name} • Owner: {customer.assignedEmployeeId?.name || 'Unassigned'}
              </p>
            </div>
          </div>

          <div className="enterprise-card p-5">
            <h3 className="text-sm font-semibold text-navy-900 mb-3">Add Interaction Note & Sentiment</h3>
            <form onSubmit={handleAddNote} className="space-y-3">
              <select
                value={noteSentiment}
                onChange={(e) => setNoteSentiment(e.target.value)}
                className="enterprise-select text-xs"
              >
                <option value="Positive">Sentiment: Positive</option>
                <option value="Neutral">Sentiment: Neutral</option>
                <option value="Negative">Sentiment: Negative</option>
              </select>
              <textarea
                rows={3}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Log internal note about customer requirement or feedback..."
                className="enterprise-input text-xs"
                required
              />
              <button type="submit" disabled={savingNote} className="enterprise-btn-primary w-full text-xs">
                <MessageSquarePlus className="w-3.5 h-3.5" />
                {savingNote ? 'Saving...' : 'Save Note'}
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Unified 360 Timeline + Associated Records */}
        <div className="lg:col-span-8 space-y-5">
          <div className="grid grid-cols-3 gap-4">
            <div className="enterprise-card p-4 text-center">
              <p className="text-[11px] text-slate-500 uppercase">Associated Leads</p>
              <p className="text-xl font-bold text-navy-900 mt-1">{leads.length}</p>
            </div>
            <div className="enterprise-card p-4 text-center">
              <p className="text-[11px] text-slate-500 uppercase">Total Calls</p>
              <p className="text-xl font-bold text-electric-600 mt-1">{calls.length}</p>
            </div>
            <div className="enterprise-card p-4 text-center">
              <p className="text-[11px] text-slate-500 uppercase">Follow-ups</p>
              <p className="text-xl font-bold text-violet-600 mt-1">{followUps.length}</p>
            </div>
          </div>

          <div className="enterprise-card p-5">
            <h3 className="text-sm font-semibold text-navy-900 mb-4 flex items-center gap-2">
              <Clock className="w-4 h-4 text-electric-600" />
              Chronological Customer 360° Timeline
            </h3>
            <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
              {timeline.map((event) => (
                <div key={event.id} className="relative pl-5 border-l-2 border-slate-200 pb-2 text-xs">
                  <div className="w-2.5 h-2.5 rounded-full bg-electric-600 absolute -left-[6px] top-1 ring-4 ring-white" />
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-navy-900">{event.title}</span>
                    {event.sentiment && <Badge label={event.sentiment} />}
                  </div>
                  <p className="text-slate-600 mt-1">{event.description}</p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    {event.actor} • {new Date(event.timestamp).toLocaleString()}
                  </p>
                </div>
              ))}
              {timeline.length === 0 && <p className="text-xs text-slate-500">No interactions recorded yet.</p>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
