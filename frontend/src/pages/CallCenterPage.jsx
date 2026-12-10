import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import {
  PhoneCall,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneOff,
  Delete,
  Radio,
  User,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCall } from '../context/CallContext';
import { Badge } from '../components/ui/Badge';

const DIAL_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

export const CallCenterPage = () => {
  const { user } = useAuth();
  const {
    telephonyConfig,
    activeCall,
    callSeconds,
    startOutgoingCall,
    simulateIncoming,
    markConnected,
    endActiveCall,
  } = useCall();

  const [phoneInput, setPhoneInput] = useState('+919820112233');
  const [customerName, setCustomerName] = useState('');
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [leads, setLeads] = useState([]);
  const [recentCalls, setRecentCalls] = useState([]);

  const loadData = async () => {
    try {
      const [leadsRes, callsRes] = await Promise.all([api.get('/leads'), api.get('/calls')]);
      setLeads((leadsRes.data.data || []).slice(0, 20));
      setRecentCalls((callsRes.data.data || []).slice(0, 8));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadData();
  }, [activeCall?._id]);

  const handleSelectLead = (leadId) => {
    setSelectedLeadId(leadId);
    const found = leads.find((l) => l._id === leadId);
    if (found) {
      setPhoneInput(found.phone);
      setCustomerName(found.customerName);
    }
  };

  const handleDial = async () => {
    if (!phoneInput.trim()) {
      toast.error('Enter a phone number to dial');
      return;
    }
    await startOutgoingCall({
      customerPhone: phoneInput.trim(),
      customerName: customerName || 'Customer',
      leadId: selectedLeadId || undefined,
    });
    loadData();
  };

  const handleSimulateIncoming = async () => {
    await simulateIncoming({
      customerPhone: phoneInput.trim() || '+919820112233',
      customerName: customerName || 'Demo Incoming Caller',
    });
  };

  const formatTimer = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const extension = user?.employeeProfileId?.extension || '1001';

  return (
    <div className="space-y-6">
      {/* Header + Central Telephony Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-navy-900">Central Call Center Console</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Unified central 2-number telephony architecture with real-time Socket.IO events & mandatory CRM disposition
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-violet-50 border border-violet-200 text-xs font-semibold text-violet-800">
            <Radio className="w-3.5 h-3.5 text-violet-600" />
            {telephonyConfig?.isDemoMode
              ? 'DEMO CALL MODE (Simulated Telephony)'
              : `Live Provider: ${telephonyConfig?.activeProvider?.toUpperCase()}`}
          </div>
          <button type="button" onClick={handleSimulateIncoming} className="enterprise-btn-secondary text-xs">
            <PhoneIncoming className="w-3.5 h-3.5 text-emerald-600" />
            Simulate Incoming Call
          </button>
        </div>
      </div>

      {/* Central Telephony Numbers Info Strip */}
      <div className="enterprise-card p-4 bg-navy-900 text-white grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-400">Central Incoming Number</p>
          <p className="text-sm font-mono font-bold text-emerald-400 mt-0.5">
            {telephonyConfig?.centralIncomingNumber || '+918045670001'}
          </p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-400">Central Outgoing Number</p>
          <p className="text-sm font-mono font-bold text-electric-400 mt-0.5">
            {telephonyConfig?.centralOutgoingNumber || '+918045670002'}
          </p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-400">Your Agent Extension</p>
          <p className="text-sm font-mono font-bold text-white mt-0.5">
            Ext #{extension} • {user?.branchId?.name || 'Organization HQ'}
          </p>
        </div>
      </div>

      {!user?.branchId && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-center gap-3 text-xs text-amber-800">
          <AlertTriangle className="w-4 h-4 flex-shrink-0 text-amber-600" />
          <span>
            Note: Super Admin does not belong to a specific branch. Sign in as a Branch Admin, Team Leader, or Employee to place branch-attributed calls.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Dial Pad & Lead Quick-Select */}
        <div className="enterprise-card p-6 lg:col-span-5 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Quick-Select CRM Lead
            </label>
            <select
              value={selectedLeadId}
              onChange={(e) => handleSelectLead(e.target.value)}
              className="enterprise-select text-xs"
            >
              <option value="">-- Choose a lead or dial manually --</option>
              {leads.map((l) => (
                <option key={l._id} value={l._id}>
                  {l.customerName} ({l.phone}) — {l.status}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Phone *</label>
              <input
                type="text"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                className="enterprise-input font-mono"
                placeholder="+919820112233"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Name</label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="enterprise-input"
                placeholder="Optional display name"
              />
            </div>
          </div>

          {/* Keypad */}
          <div className="grid grid-cols-3 gap-2.5 max-w-xs mx-auto pt-2">
            {DIAL_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setPhoneInput((prev) => prev + k)}
                className="h-12 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 active:bg-slate-200 text-base font-bold text-navy-900 transition-colors"
              >
                {k}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-center gap-3 max-w-xs mx-auto">
            <button
              type="button"
              onClick={() => setPhoneInput((p) => p.slice(0, -1))}
              className="enterprise-btn-secondary px-4 py-2.5"
              title="Backspace"
            >
              <Delete className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={Boolean(activeCall)}
              onClick={handleDial}
              className="enterprise-btn-primary flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700"
            >
              <PhoneCall className="w-4 h-4" />
              Start Call
            </button>
          </div>
        </div>

        {/* Active Call Stage + Recent Call History */}
        <div className="lg:col-span-7 space-y-5">
          {/* Active Call Card */}
          <div className="enterprise-card p-6 bg-gradient-to-br from-white to-slate-50">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-navy-900">Active Call Session</h3>
              {activeCall ? (
                <Badge label={activeCall.status} />
              ) : (
                <span className="text-xs text-slate-400">Idle — Ready to dial</span>
              )}
            </div>

            {activeCall ? (
              <div className="space-y-5">
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-electric-600 text-white flex items-center justify-center shadow-md">
                    <User className="w-7 h-7" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-lg font-bold text-navy-900 truncate">{activeCall.customerName}</p>
                    <p className="text-sm font-mono text-slate-600">{activeCall.customerPhone}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {activeCall.direction.toUpperCase()} via {activeCall.centralNumber} • SID: {activeCall.callSid}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="inline-flex items-center gap-1.5 text-2xl font-mono font-bold text-navy-900">
                      <Clock className="w-5 h-5 text-electric-600" />
                      {activeCall.status === 'connected' ? formatTimer(callSeconds) : '00:00'}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {activeCall.isDemoCall ? 'DEMO CALL MODE' : activeCall.provider}
                    </p>
                  </div>
                </div>

                {/* Call Controls */}
                <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-slate-200">
                  {activeCall.status === 'ringing' && (
                    <button
                      type="button"
                      onClick={markConnected}
                      className="enterprise-btn-primary bg-emerald-600 hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Simulate Call Connected
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => endActiveCall('completed')}
                    className="enterprise-btn-danger"
                  >
                    <PhoneOff className="w-4 h-4" />
                    End Call & Open Disposition
                  </button>
                  {activeCall.status === 'ringing' && (
                    <button
                      type="button"
                      onClick={() => endActiveCall('missed')}
                      className="enterprise-btn-secondary"
                    >
                      Mark No Answer / Missed
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-10 text-center text-xs text-slate-500">
                Select a CRM lead or enter a number on the dial pad to start a simulated call.
                Disconnecting a call automatically triggers the mandatory Call Disposition modal.
              </div>
            )}
          </div>

          {/* Recent Calls Strip */}
          <div className="enterprise-card p-5">
            <h3 className="text-sm font-semibold text-navy-900 mb-3">Recent Call Activity</h3>
            <div className="divide-y divide-slate-100">
              {recentCalls.map((c) => (
                <div key={c._id} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {c.direction === 'incoming' ? (
                      <PhoneIncoming className="w-4 h-4 text-violet-600 flex-shrink-0" />
                    ) : (
                      <PhoneOutgoing className="w-4 h-4 text-electric-600 flex-shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-navy-900 truncate">{c.customerName}</p>
                      <p className="text-slate-400">
                        {c.customerPhone} • {c.durationSeconds}s • {c.isDemoCall ? 'DEMO' : c.provider}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {c.dispositionId?.outcome && <span className="text-slate-600 font-medium">{c.dispositionId.outcome}</span>}
                    <Badge label={c.status} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
