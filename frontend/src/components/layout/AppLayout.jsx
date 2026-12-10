import { useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Users,
  UsersRound,
  Target,
  UserCheck,
  PhoneCall,
  History,
  CalendarClock,
  Disc3,
  BarChart3,
  Sparkles,
  Bell,
  ShieldCheck,
  Settings,
  Search,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Radio,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCall } from '../../context/CallContext';
import api from '../../api/client';

const ROLE_LABELS = {
  super_admin: 'Super Admin',
  branch_admin: 'Branch Admin',
  team_leader: 'Team Leader',
  employee: 'Employee',
};

const ROLE_BADGE_STYLES = {
  super_admin: 'bg-violet-100 text-violet-800 border-violet-200',
  branch_admin: 'bg-blue-100 text-blue-800 border-blue-200',
  team_leader: 'bg-amber-100 text-amber-800 border-amber-200',
  employee: 'bg-emerald-100 text-emerald-800 border-emerald-200',
};

export const AppLayout = () => {
  const {
    user,
    logout,
    selectedBranchId,
    setSelectedBranchId,
    unreadNotifications,
    canAccessRecordings,
    updateAvailability,
  } = useAuth();
  const { activeCall, callSeconds, telephonyConfig } = useCall();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [branches, setBranches] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);

  useEffect(() => {
    if (user?.role === 'super_admin') {
      api
        .get('/branches')
        .then((res) => setBranches(res.data.data || []))
        .catch(() => {});
    }
  }, [user?.role]);

  useEffect(() => {
    const t = setTimeout(async () => {
      if (searchQuery.trim().length >= 2) {
        try {
          const res = await api.get(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
          setSearchResults(res.data.data);
        } catch {
          setSearchResults(null);
        }
      } else {
        setSearchResults(null);
      }
    }, 280);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const navItems = [
    { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, roles: ['super_admin', 'branch_admin', 'team_leader', 'employee'] },
    { label: 'Branches', to: '/branches', icon: Building2, roles: ['super_admin', 'branch_admin'] },
    { label: 'Employees', to: '/employees', icon: Users, roles: ['super_admin', 'branch_admin', 'team_leader'] },
    { label: 'Teams', to: '/teams', icon: UsersRound, roles: ['super_admin', 'branch_admin', 'team_leader'] },
    { label: 'Leads & CRM', to: '/leads', icon: Target, roles: ['super_admin', 'branch_admin', 'team_leader', 'employee'] },
    { label: 'Customers 360°', to: '/customers', icon: UserCheck, roles: ['super_admin', 'branch_admin', 'team_leader', 'employee'] },
    { label: 'Call Center', to: '/call-center', icon: PhoneCall, roles: ['super_admin', 'branch_admin', 'team_leader', 'employee'] },
    { label: 'Call History', to: '/call-history', icon: History, roles: ['super_admin', 'branch_admin', 'team_leader', 'employee'] },
    { label: 'Follow-ups', to: '/follow-ups', icon: CalendarClock, roles: ['super_admin', 'branch_admin', 'team_leader', 'employee'] },
    ...(canAccessRecordings
      ? [{ label: 'Recordings', to: '/recordings', icon: Disc3, roles: ['super_admin', 'branch_admin', 'team_leader'] }]
      : []),
    { label: 'Smart Insights', to: '/smart-insights', icon: Sparkles, roles: ['super_admin', 'branch_admin', 'team_leader', 'employee'] },
    { label: 'Reports & Analytics', to: '/reports', icon: BarChart3, roles: ['super_admin', 'branch_admin', 'team_leader', 'employee'] },
    { label: 'Notifications', to: '/notifications', icon: Bell, badge: unreadNotifications, roles: ['super_admin', 'branch_admin', 'team_leader', 'employee'] },
    { label: 'Audit Logs', to: '/audit-logs', icon: ShieldCheck, roles: ['super_admin', 'branch_admin', 'team_leader'] },
    { label: 'Settings', to: '/settings', icon: Settings, roles: ['super_admin', 'branch_admin', 'team_leader', 'employee'] },
  ].filter((item) => item.roles.includes(user?.role));

  const formatTimer = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const SidebarContent = ({ isMobile = false }) => (
    <div className="flex flex-col h-full bg-navy-900 text-slate-200 select-none">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-4 h-16 border-b border-white/10">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-electric-500 to-violet-600 flex items-center justify-center text-white font-bold shadow-md flex-shrink-0">
            MC
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-wide text-white truncate">MY CONNECT</div>
              <div className="text-[10px] text-slate-400 truncate">Enterprise Telecalling ERP</div>
            </div>
          )}
        </div>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => isMobile && setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-electric-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`
              }
              title={collapsed && !isMobile ? item.label : undefined}
            >
              <div className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 flex-shrink-0" />
                {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
              </div>
              {(!collapsed || isMobile) && item.badge > 0 && (
                <span className="ml-2 px-2 py-0.5 text-[10px] font-bold rounded-full bg-rose-500 text-white">
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Demo Mode / Telephony Indicator */}
      {(!collapsed || isMobile) && (
        <div className="p-3 m-3 rounded-xl bg-navy-800 border border-white/10 text-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-slate-400 font-medium">Telephony Mode</span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-300 text-[10px] font-semibold">
              <Radio className="w-3 h-3" />
              {telephonyConfig?.isDemoMode ? 'DEMO' : telephonyConfig?.activeProvider?.toUpperCase()}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 truncate">
            In: {telephonyConfig?.centralIncomingNumber || '+918045670001'}
          </p>
          <p className="text-[11px] text-slate-400 truncate">
            Out: {telephonyConfig?.centralOutgoingNumber || '+918045670002'}
          </p>
        </div>
      )}
    </div>
  );

  const avail = user?.employeeProfileId?.availabilityStatus || 'available';

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col flex-shrink-0 transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        <div className="fixed top-0 bottom-0 left-0 z-30 flex flex-col" style={{ width: collapsed ? '5rem' : '16rem' }}>
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-navy-950/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            <SidebarContent isMobile={true} />
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-slate-200/80 px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Global Search */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search leads, customers, phone, or employee..."
                className="w-full pl-9 pr-4 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:border-electric-500 focus:outline-none focus:ring-2 focus:ring-electric-500/20"
              />
              {searchResults && (
                <div className="absolute left-0 right-0 mt-2 rounded-xl bg-white shadow-elevated border border-slate-200 p-3 z-50 space-y-2.5 max-h-80 overflow-y-auto">
                  {searchResults.leads?.length === 0 &&
                  searchResults.customers?.length === 0 &&
                  searchResults.employees?.length === 0 ? (
                    <p className="text-xs text-slate-500 py-2 text-center">No matching records found</p>
                  ) : (
                    <>
                      {searchResults.leads?.length > 0 && (
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 mb-1">
                            Leads
                          </p>
                          {searchResults.leads.map((l) => (
                            <button
                              key={l._id}
                              type="button"
                              onClick={() => {
                                setSearchQuery('');
                                setSearchResults(null);
                                navigate(`/leads/${l._id}`);
                              }}
                              className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-50 flex items-center justify-between text-xs"
                            >
                              <span className="font-medium text-navy-900">{l.customerName}</span>
                              <span className="text-slate-500">{l.leadId}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.customers?.length > 0 && (
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 mb-1">
                            Customers 360°
                          </p>
                          {searchResults.customers.map((c) => (
                            <button
                              key={c._id}
                              type="button"
                              onClick={() => {
                                setSearchQuery('');
                                setSearchResults(null);
                                navigate(`/customers/${c._id}`);
                              }}
                              className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-50 flex items-center justify-between text-xs"
                            >
                              <span className="font-medium text-navy-900">{c.name}</span>
                              <span className="text-slate-500">{c.phone}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Active Call Pill */}
            {activeCall && (
              <button
                type="button"
                onClick={() => navigate('/call-center')}
                className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold animate-pulse"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                {activeCall.customerName} • {activeCall.status === 'connected' ? formatTimer(callSeconds) : 'Ringing...'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            {/* Branch Selector (Super Admin) or Assigned Branch Indicator */}
            {user?.role === 'super_admin' ? (
              <select
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="hidden sm:block rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-electric-500 focus:outline-none"
                title="Scope dashboard by branch"
              >
                <option value="all">All Branches (Org-wide)</option>
                {branches.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            ) : (
              user?.branchId && (
                <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium">
                  <Building2 className="w-3.5 h-3.5 text-slate-500" />
                  {user.branchId.name}
                </span>
              )
            )}

            {/* Availability Selector */}
            <select
              value={avail}
              onChange={(e) => updateAvailability(e.target.value)}
              className="hidden md:block rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700"
              title="Your availability status"
            >
              <option value="available">Available</option>
              <option value="busy">Busy</option>
              <option value="offline">Offline</option>
            </select>

            {/* Notifications Bell */}
            <button
              type="button"
              onClick={() => navigate('/notifications')}
              className="relative p-2 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadNotifications > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-rose-600 text-[10px] font-bold text-white flex items-center justify-center">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>

            {/* User Profile + Role Badge */}
            <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
              <div className="hidden sm:block text-right">
                <div className="text-xs font-semibold text-navy-900 leading-tight">{user?.name}</div>
                <span
                  className={`inline-block mt-0.5 px-2 py-0.2 rounded-full text-[10px] font-semibold border ${
                    ROLE_BADGE_STYLES[user?.role] || ''
                  }`}
                >
                  {ROLE_LABELS[user?.role] || user?.role}
                </span>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  navigate('/login');
                }}
                className="p-2 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
