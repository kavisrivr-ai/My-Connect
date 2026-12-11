import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import api from '../api/client';

const AuthContext = createContext(null);

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5050';

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('my_connect_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      localStorage.removeItem('my_connect_user');
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('my_connect_token'));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('my_connect_token')));
  const [selectedBranchId, setSelectedBranchId] = useState('all');
  const [socket, setSocket] = useState(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const fetchNotificationsCount = useCallback(async () => {
    if (!localStorage.getItem('my_connect_token')) return;
    try {
      const res = await api.get('/notifications');
      setUnreadNotifications(res.data.unreadCount || 0);
    } catch {
      // ignore
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const t = localStorage.getItem('my_connect_token');
    if (!t) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.user);
      localStorage.setItem('my_connect_user', JSON.stringify(res.data.user));
      if (res.data.user.role !== 'super_admin' && res.data.user.branchId?._id) {
        setSelectedBranchId(res.data.user.branchId._id);
      }
      await fetchNotificationsCount();
    } catch {
      localStorage.removeItem('my_connect_token');
      localStorage.removeItem('my_connect_user');
      setUser(null);
      setToken(null);
    } finally {
      setLoading(false);
    }
  }, [fetchNotificationsCount]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  useEffect(() => {
    if (!user?._id) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return undefined;
    }

    const s = io(SOCKET_URL, {
      auth: {
        userId: user._id,
        branchId: user.branchId?._id || user.branchId || null,
        role: user.role,
      },
      transports: ['websocket', 'polling'],
    });

    s.on('notification:new', (notif) => {
      setUnreadNotifications((prev) => prev + 1);
      toast(notif.title, {
        icon: '🔔',
        duration: 4000,
      });
    });

    setSocket(s);
    return () => {
      s.disconnect();
    };
  }, [user?._id]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { token: newToken, user: loggedUser } = res.data;
    localStorage.setItem('my_connect_token', newToken);
    localStorage.setItem('my_connect_user', JSON.stringify(loggedUser));
    setToken(newToken);
    setUser(loggedUser);
    if (loggedUser.role !== 'super_admin' && loggedUser.branchId?._id) {
      setSelectedBranchId(loggedUser.branchId._id);
    } else {
      setSelectedBranchId('all');
    }
    await fetchNotificationsCount();
    return loggedUser;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    } finally {
      localStorage.removeItem('my_connect_token');
      localStorage.removeItem('my_connect_user');
      setUser(null);
      setToken(null);
      setSelectedBranchId('all');
      if (socket) socket.disconnect();
    }
  };

  const updateAvailability = async (availabilityStatus) => {
    const res = await api.patch('/auth/availability', { availabilityStatus });
    setUser((prev) => {
      if (!prev) return prev;
      const updated = {
        ...prev,
        employeeProfileId: {
          ...(prev.employeeProfileId || {}),
          availabilityStatus: res.data.availabilityStatus,
        },
      };
      localStorage.setItem('my_connect_user', JSON.stringify(updated));
      return updated;
    });
    toast.success(`Availability set to ${availabilityStatus.replace('_', ' ')}`);
  };

  const canAccessRecordings =
    user?.role === 'super_admin' ||
    user?.role === 'branch_admin' ||
    (user?.role === 'team_leader' && Boolean(user?.permissions?.canAccessRecordings));

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        login,
        logout,
        socket,
        selectedBranchId,
        setSelectedBranchId,
        unreadNotifications,
        setUnreadNotifications,
        fetchNotificationsCount,
        updateAvailability,
        canAccessRecordings,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
