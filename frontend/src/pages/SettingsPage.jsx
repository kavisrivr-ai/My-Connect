import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { Phone, Shield, Save, Lock } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCall } from '../context/CallContext';
import { Badge } from '../components/ui/Badge';

export const SettingsPage = () => {
  const { user } = useAuth();
  const { telephonyConfig, loadTelephonyConfig } = useCall();
  const isSuperAdmin = user?.role === 'super_admin';

  const [telForm, setTelForm] = useState({
    organizationName: 'MY CONNECT Enterprise',
    provider: 'demo',
    centralIncomingNumber: '+918045670001',
    centralOutgoingNumber: '+918045670002',
    recordingEnabled: true,
  });
  const [usersList, setUsersList] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (telephonyConfig) {
      setTelForm({
        organizationName: telephonyConfig.organizationName || 'MY CONNECT Enterprise',
        provider: telephonyConfig.configuredProvider || 'demo',
        centralIncomingNumber: telephonyConfig.centralIncomingNumber || '+918045670001',
        centralOutgoingNumber: telephonyConfig.centralOutgoingNumber || '+918045670002',
        recordingEnabled: Boolean(telephonyConfig.recordingEnabled),
      });
    }
  }, [telephonyConfig]);

  const loadUsers = async () => {
    if (!isSuperAdmin) return;
    try {
      const res = await api.get('/users');
      setUsersList(res.data.data || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadUsers();
  }, [isSuperAdmin]);

  const handleSaveTelephony = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/telephony', telForm);
      await loadTelephonyConfig();
      toast.success('Central telephony configuration updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update telephony');
    } finally {
      setSaving(false);
    }
  };

  const toggleRecordingAccess = async (targetUser) => {
    try {
      await api.patch(`/users/${targetUser._id}/permissions`, {
        permissions: {
          ...targetUser.permissions,
          canAccessRecordings: !targetUser.permissions?.canAccessRecordings,
        },
      });
      toast.success(`Updated recording permission for ${targetUser.name}`);
      loadUsers();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update permission');
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h1 className="text-xl font-bold text-navy-900">Platform Settings & Security</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Central telephony configuration, role permissions, and account profile
        </p>
      </div>

      {/* Account Card */}
      <div className="enterprise-card p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
        <div>
          <span className="text-slate-500">Signed In User</span>
          <p className="text-sm font-bold text-navy-900 mt-0.5">{user?.name}</p>
          <p className="text-slate-500">{user?.email}</p>
        </div>
        <div>
          <span className="text-slate-500">Assigned Role</span>
          <p className="text-sm font-bold text-electric-600 capitalize mt-0.5">
            {user?.role?.replace('_', ' ')}
          </p>
          <p className="text-slate-500">{user?.branchId?.name || 'Organization-Wide Access'}</p>
        </div>
        <div>
          <span className="text-slate-500">Extension & ID</span>
          <p className="text-sm font-mono font-bold text-navy-900 mt-0.5">
            Ext #{user?.employeeProfileId?.extension || '1001'}
          </p>
          <p className="text-slate-500">{user?.employeeProfileId?.employeeId || 'MC-HQ'}</p>
        </div>
      </div>

      {/* Central Telephony Config */}
      <div className="enterprise-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Phone className="w-5 h-5 text-electric-600" />
            <div>
              <h3 className="text-sm font-bold text-navy-900">Central Telephony Configuration</h3>
              <p className="text-xs text-slate-500">
                Business rule: Organization uses exactly 1 Central Incoming and 1 Central Outgoing number across all branches.
              </p>
            </div>
          </div>
          {!isSuperAdmin && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-medium">
              <Lock className="w-3.5 h-3.5" /> Super Admin Only
            </span>
          )}
        </div>

        <form onSubmit={handleSaveTelephony} className="space-y-4 pt-2 border-t border-slate-100">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Central Incoming Number *
              </label>
              <input
                type="text"
                value={telForm.centralIncomingNumber}
                onChange={(e) => setTelForm({ ...telForm, centralIncomingNumber: e.target.value })}
                disabled={!isSuperAdmin}
                className="enterprise-input font-mono"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Central Outgoing Number *
              </label>
              <input
                type="text"
                value={telForm.centralOutgoingNumber}
                onChange={(e) => setTelForm({ ...telForm, centralOutgoingNumber: e.target.value })}
                disabled={!isSuperAdmin}
                className="enterprise-input font-mono"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Telephony Provider Adapter
              </label>
              <select
                value={telForm.provider}
                onChange={(e) => setTelForm({ ...telForm, provider: e.target.value })}
                disabled={!isSuperAdmin}
                className="enterprise-select"
              >
                <option value="demo">DEMO CALL MODE (Simulated Telephony)</option>
                <option value="exotel">Exotel Adapter (Requires Env Credentials)</option>
                <option value="plivo">Plivo Adapter (Requires Env Credentials)</option>
              </select>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 pt-4">
              <input
                type="checkbox"
                checked={telForm.recordingEnabled}
                onChange={(e) => setTelForm({ ...telForm, recordingEnabled: e.target.checked })}
                disabled={!isSuperAdmin}
                className="rounded border-slate-300 text-electric-600"
              />
              Automatically request call recordings for eligible calls
            </label>
          </div>

          {isSuperAdmin && (
            <div className="flex justify-end">
              <button type="submit" disabled={saving} className="enterprise-btn-primary">
                <Save className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Telephony Configuration'}
              </button>
            </div>
          )}
        </form>
      </div>

      {/* Super Admin Roles & Recording Permissions Matrix */}
      {isSuperAdmin && (
        <div className="enterprise-card overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
            <Shield className="w-4 h-4 text-violet-600" />
            <div>
              <h3 className="text-sm font-bold text-navy-900">Roles & Call Recording Authorization Matrix</h3>
              <p className="text-xs text-slate-500">
                Employees are permanently restricted from recordings. Team Leaders require explicit authorization.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Branch</th>
                  <th className="px-4 py-3">Recording Access</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {usersList.map((u) => (
                  <tr key={u._id}>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-navy-900">{u.name}</div>
                      <div className="text-slate-400">{u.email}</div>
                    </td>
                    <td className="px-4 py-2.5 capitalize">{u.role.replace('_', ' ')}</td>
                    <td className="px-4 py-2.5">{u.branchId?.name || 'Organization'}</td>
                    <td className="px-4 py-2.5">
                      {u.role === 'employee' ? (
                        <Badge label="Restricted" variant="Negative" />
                      ) : u.role === 'super_admin' || u.role === 'branch_admin' ? (
                        <Badge label="Authorized (Admin)" variant="Positive" />
                      ) : (
                        <button
                          type="button"
                          onClick={() => toggleRecordingAccess(u)}
                          className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                            u.permissions?.canAccessRecordings
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {u.permissions?.canAccessRecordings ? 'Authorized (Click to Revoke)' : 'Denied (Click to Authorize)'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
