import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { PhoneOff, CheckCircle2, CalendarClock } from 'lucide-react';
import api from '../../api/client';
import { Modal } from '../ui/Modal';
import { useCall } from '../../context/CallContext';

const OUTCOMES = [
  'Interested',
  'Not Interested',
  'No Answer',
  'Busy',
  'Call Back',
  'Converted',
  'Wrong Number',
];

const LEAD_STATUSES = [
  'New',
  'Contacted',
  'Interested',
  'Not Interested',
  'Qualified',
  'Converted',
  'Lost',
];

export const MandatoryDispositionModal = () => {
  const { pendingDispositionCall, clearDisposition } = useCall();
  const [outcome, setOutcome] = useState('Interested');
  const [customerResponse, setCustomerResponse] = useState('');
  const [sentiment, setSentiment] = useState('Positive');
  const [notes, setNotes] = useState('');
  const [leadStatusUpdatedTo, setLeadStatusUpdatedTo] = useState('Contacted');
  const [followUpRequired, setFollowUpRequired] = useState(true);
  const [followUpDate, setFollowUpDate] = useState(() => {
    const tmr = new Date(Date.now() + 86400000);
    return tmr.toISOString().slice(0, 10);
  });
  const [followUpTime, setFollowUpTime] = useState('11:00');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (pendingDispositionCall) {
      if (pendingDispositionCall.status === 'missed') {
        setOutcome('No Answer');
        setSentiment('Neutral');
        setCustomerResponse('Customer did not answer the call.');
        setLeadStatusUpdatedTo('Contacted');
      } else {
        setOutcome('Interested');
        setSentiment('Positive');
        setCustomerResponse('');
        setLeadStatusUpdatedTo(pendingDispositionCall.leadId?.status || 'Contacted');
      }
    }
  }, [pendingDispositionCall?._id]);

  if (!pendingDispositionCall) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!customerResponse.trim()) {
      toast.error('Customer response is mandatory to complete disposition.');
      return;
    }
    if (followUpRequired && !followUpDate) {
      toast.error('Please select a follow-up date.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/call-dispositions', {
        callId: pendingDispositionCall._id,
        outcome,
        customerResponse,
        sentiment,
        notes,
        leadStatusUpdatedTo,
        followUpRequired,
        followUpDate: followUpRequired ? followUpDate : '',
        followUpTime: followUpRequired ? followUpTime : '',
      });
      toast.success('Call disposition saved & CRM updated');
      clearDisposition();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save disposition');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={Boolean(pendingDispositionCall)}
      onClose={() => {}}
      preventClose={true}
      maxWidth="max-w-xl"
      title="Mandatory Call Disposition"
      subtitle={`Call ${pendingDispositionCall.callSid} with ${pendingDispositionCall.customerName} (${pendingDispositionCall.customerPhone})`}
    >
      <div className="mb-4 flex items-center gap-3 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-800">
        <PhoneOff className="w-4 h-4 flex-shrink-0 text-amber-600" />
        <span>
          Call ended ({pendingDispositionCall.status}, {pendingDispositionCall.durationSeconds}s).
          Disposition cannot be skipped — complete this form to update the CRM.
        </span>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Call Outcome *
            </label>
            <select
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              className="enterprise-select"
              required
            >
              {OUTCOMES.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Customer Sentiment *
            </label>
            <select
              value={sentiment}
              onChange={(e) => setSentiment(e.target.value)}
              className="enterprise-select"
              required
            >
              <option value="Positive">Positive</option>
              <option value="Neutral">Neutral</option>
              <option value="Negative">Negative</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Customer Response *
          </label>
          <input
            type="text"
            value={customerResponse}
            onChange={(e) => setCustomerResponse(e.target.value)}
            placeholder="Summarize what the customer said on the call..."
            className="enterprise-input"
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Update Lead Status
            </label>
            <select
              value={leadStatusUpdatedTo}
              onChange={(e) => setLeadStatusUpdatedTo(e.target.value)}
              className="enterprise-select"
            >
              {LEAD_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end pb-2">
            <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={followUpRequired}
                onChange={(e) => setFollowUpRequired(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-electric-600 focus:ring-electric-500"
              />
              <CalendarClock className="w-4 h-4 text-electric-600" />
              Schedule Follow-up
            </label>
          </div>
        </div>

        {followUpRequired && (
          <div className="grid grid-cols-2 gap-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Follow-up Date *
              </label>
              <input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="enterprise-input"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Follow-up Time
              </label>
              <input
                type="time"
                value={followUpTime}
                onChange={(e) => setFollowUpTime(e.target.value)}
                className="enterprise-input"
              />
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Internal Call Notes
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Next steps, pricing objections, or key requirements..."
            className="enterprise-input"
          />
        </div>

        <div className="pt-2 flex justify-end">
          <button type="submit" disabled={submitting} className="enterprise-btn-primary w-full sm:w-auto">
            <CheckCircle2 className="w-4 h-4" />
            {submitting ? 'Saving Disposition...' : 'Save Disposition & Continue'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
