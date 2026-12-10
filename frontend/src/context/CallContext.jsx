import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { useAuth } from './AuthContext';

const CallContext = createContext(null);

export const CallProvider = ({ children }) => {
  const { user, socket } = useAuth();
  const [telephonyConfig, setTelephonyConfig] = useState(null);
  const [activeCall, setActiveCall] = useState(null);
  const [incomingCall, setIncomingCall] = useState(null);
  const [callSeconds, setCallSeconds] = useState(0);
  const [pendingDispositionCall, setPendingDispositionCall] = useState(null);
  const timerRef = useRef(null);

  const loadTelephonyConfig = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.get('/telephony');
      setTelephonyConfig(res.data.data);
    } catch {
      // ignore
    }
  }, [user]);

  const checkPendingDispositions = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api.get('/calls/pending-dispositions');
      if (res.data.data?.length > 0) {
        setPendingDispositionCall(res.data.data[0]);
      }
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    loadTelephonyConfig();
    checkPendingDispositions();
  }, [loadTelephonyConfig, checkPendingDispositions]);

  useEffect(() => {
    if (!socket) return undefined;

    const onIncoming = (call) => {
      setIncomingCall(call);
      toast(`Incoming call from ${call.customerName}`, { icon: '📞', duration: 6000 });
    };

    const onStatus = (call) => {
      setActiveCall((prev) => {
        if (prev && prev._id === call._id) {
          if (['completed', 'missed', 'busy', 'failed'].includes(call.status)) {
            return null;
          }
          return call;
        }
        return prev;
      });
    };

    socket.on('call:incoming', onIncoming);
    socket.on('call:status', onStatus);

    return () => {
      socket.off('call:incoming', onIncoming);
      socket.off('call:status', onStatus);
    };
  }, [socket]);

  useEffect(() => {
    if (activeCall?.status === 'connected') {
      timerRef.current = setInterval(() => {
        setCallSeconds((s) => s + 1);
      }, 1000);
    } else {
      clearInterval(timerRef.current);
      if (!activeCall) setCallSeconds(0);
    }
    return () => clearInterval(timerRef.current);
  }, [activeCall?.status, activeCall?._id]);

  const startOutgoingCall = async ({ customerPhone, customerName, leadId, customerId }) => {
    if (pendingDispositionCall) {
      toast.error('Please submit the pending call disposition before starting another call.');
      return null;
    }
    const res = await api.post('/calls/initiate', {
      customerPhone,
      customerName,
      leadId,
      customerId,
      direction: 'outgoing',
    });
    const call = res.data.data;
    setActiveCall(call);
    setCallSeconds(0);
    toast.success(`Dialing ${call.customerName} via ${call.centralNumber} (${call.isDemoCall ? 'DEMO CALL MODE' : call.provider})`);
    return call;
  };

  const simulateIncoming = async (payload = {}) => {
    if (pendingDispositionCall) {
      toast.error('Submit the pending call disposition first.');
      return null;
    }
    const res = await api.post('/calls/simulate-incoming', payload);
    setIncomingCall(res.data.data);
    return res.data.data;
  };

  const answerIncomingCall = async () => {
    if (!incomingCall) return;
    const res = await api.patch(`/calls/${incomingCall._id}/status`, { status: 'connected' });
    setActiveCall(res.data.data);
    setIncomingCall(null);
    setCallSeconds(0);
  };

  const rejectIncomingCall = async () => {
    if (!incomingCall) return;
    const res = await api.patch(`/calls/${incomingCall._id}/status`, { status: 'missed', durationSeconds: 0 });
    setIncomingCall(null);
    setPendingDispositionCall(res.data.data);
    toast('Incoming call rejected — Disposition required.', { icon: '⚠️' });
  };

  const markConnected = async () => {
    if (!activeCall) return;
    const res = await api.patch(`/calls/${activeCall._id}/status`, { status: 'connected' });
    setActiveCall(res.data.data);
  };

  const endActiveCall = async (terminalStatus = 'completed') => {
    if (!activeCall) return;
    const duration = terminalStatus === 'completed' ? Math.max(callSeconds, 1) : 0;
    const res = await api.patch(`/calls/${activeCall._id}/status`, {
      status: terminalStatus,
      durationSeconds: duration,
    });
    const finished = res.data.data;
    setActiveCall(null);
    setCallSeconds(0);
    setPendingDispositionCall(finished);
    return finished;
  };

  const clearDisposition = () => {
    setPendingDispositionCall(null);
    checkPendingDispositions();
  };

  return (
    <CallContext.Provider
      value={{
        telephonyConfig,
        loadTelephonyConfig,
        activeCall,
        incomingCall,
        callSeconds,
        pendingDispositionCall,
        startOutgoingCall,
        simulateIncoming,
        answerIncomingCall,
        rejectIncomingCall,
        markConnected,
        endActiveCall,
        clearDisposition,
      }}
    >
      {children}
    </CallContext.Provider>
  );
};

export const useCall = () => useContext(CallContext);
