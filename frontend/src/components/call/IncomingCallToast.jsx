import { PhoneIncoming, PhoneCall, PhoneOff } from 'lucide-react';
import { useCall } from '../../context/CallContext';

export const IncomingCallToast = () => {
  const { incomingCall, answerIncomingCall, rejectIncomingCall } = useCall();

  if (!incomingCall) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 w-80 rounded-2xl bg-navy-900 text-white shadow-elevated border border-electric-500/40 p-4 animate-bounce-once">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400 animate-pulse">
          <PhoneIncoming className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-electric-400">
              Incoming Call (DEMO)
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-300">
              {incomingCall.centralNumber}
            </span>
          </div>
          <p className="text-sm font-semibold truncate mt-0.5">{incomingCall.customerName}</p>
          <p className="text-xs text-slate-300">{incomingCall.customerPhone}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={answerIncomingCall}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-semibold text-white transition-colors"
        >
          <PhoneCall className="w-3.5 h-3.5" />
          Answer
        </button>
        <button
          type="button"
          onClick={rejectIncomingCall}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 px-3 py-2 text-xs font-semibold text-white transition-colors"
        >
          <PhoneOff className="w-3.5 h-3.5" />
          Reject
        </button>
      </div>
    </div>
  );
};
