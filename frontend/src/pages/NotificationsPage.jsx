import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Bell, CheckCheck, Check } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { TableSkeleton, EmptyState } from '../components/ui/Feedback';

export const NotificationsPage = () => {
  const { setUnreadNotifications } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.data || []);
      setUnreadNotifications(res.data.unreadCount || 0);
    } catch {
      toast.error('Failed to load notifications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markRead = async (n) => {
    try {
      if (!n.isRead) {
        await api.patch(`/notifications/${n._id}/read`);
      }
      if (n.link) navigate(n.link);
      else loadNotifications();
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      toast.success('All notifications marked as read');
      loadNotifications();
    } catch {
      toast.error('Failed to update notifications');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-navy-900">Notification Center</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time Socket.IO alerts for leads, incoming/missed calls, and follow-ups (FCM mobile push-ready)
          </p>
        </div>
        <button type="button" onClick={markAllRead} className="enterprise-btn-secondary text-xs">
          <CheckCheck className="w-4 h-4" />
          Mark All Read
        </button>
      </div>

      {loading ? (
        <TableSkeleton />
      ) : notifications.length === 0 ? (
        <EmptyState icon={Bell} title="All caught up" description="You have no notifications." />
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <div
              key={n._id}
              onClick={() => markRead(n)}
              className={`enterprise-card p-4 flex items-start justify-between gap-4 cursor-pointer hover:border-electric-400 ${
                !n.isRead ? 'bg-blue-50/50 border-blue-200' : ''
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  {!n.isRead && <span className="w-2 h-2 rounded-full bg-electric-600" />}
                  <h4 className="text-sm font-semibold text-navy-900">{n.title}</h4>
                  <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 text-slate-500">
                    {n.type.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                <p className="text-[11px] text-slate-400 mt-1">{new Date(n.createdAt).toLocaleString()}</p>
              </div>
              {!n.isRead && (
                <span className="text-electric-600 text-xs flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> Read
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
