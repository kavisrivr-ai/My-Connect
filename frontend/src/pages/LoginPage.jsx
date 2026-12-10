import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ShieldCheck, PhoneCall, Sparkles, ArrowRight, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  {
    role: 'Super Admin',
    email: 'superadmin@myconnect.io',
    desc: 'Org-wide access, branches, central telephony & analytics',
    badge: 'bg-violet-100 text-violet-700',
  },
  {
    role: 'Branch Admin',
    email: 'branch.mumbai@myconnect.io',
    desc: 'Mumbai HQ branch isolation, team & lead management',
    badge: 'bg-blue-100 text-blue-700',
  },
  {
    role: 'Team Leader',
    email: 'tl.mumbai@myconnect.io',
    desc: 'Team oversight, follow-ups & lead reassignment',
    badge: 'bg-amber-100 text-amber-700',
  },
  {
    role: 'Employee',
    email: 'emp.mumbai1@myconnect.io',
    desc: 'Personal pipeline, call center & mandatory disposition',
    badge: 'bg-emerald-100 text-emerald-700',
  },
];

export const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('superadmin@myconnect.io');
  const [password, setPassword] = useState('Connect@123');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await login(email, password);
      toast.success(`Welcome back, ${user.name}`);
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickFill = async (demoEmail) => {
    setEmail(demoEmail);
    setPassword('Connect@123');
    setSubmitting(true);
    try {
      const user = await login(demoEmail, 'Connect@123');
      toast.success(`Signed in as ${user.name} (${user.role.replace('_', ' ')})`);
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Demo login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-slate-50">
      {/* Left Brand Showcase */}
      <div className="lg:col-span-6 bg-navy-900 text-white p-8 lg:p-14 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-electric-600/20 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-violet-600/20 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="inline-flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-electric-500 to-violet-600 flex items-center justify-center text-white font-extrabold text-lg shadow-lg">
              MC
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-wide">MY CONNECT</h1>
              <p className="text-xs text-slate-400">One Platform. Every Connection. Total Control.</p>
            </div>
          </div>

          <div className="mt-14 max-w-lg">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-electric-400 text-xs font-semibold mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              Enterprise Telecalling ERP & CRM
            </span>
            <h2 className="text-3xl lg:text-4xl font-bold leading-tight tracking-tight">
              Centralized Telephony Meets Intelligent Branch CRM.
            </h2>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed">
              Manage multi-branch sales operations, enforce strict branch-level data isolation, run
              real-time central virtual telephony, and track conversions with zero missed dispositions.
            </p>
          </div>
        </div>

        <div className="relative z-10 mt-10 grid sm:grid-cols-2 gap-4">
          <div className="rounded-xl bg-navy-800/80 border border-white/10 p-4">
            <PhoneCall className="w-5 h-5 text-electric-400 mb-2" />
            <h3 className="text-sm font-semibold">Central 2-Number Architecture</h3>
            <p className="text-xs text-slate-400 mt-1">
              One central incoming & one central outgoing line across every branch with Exotel/Plivo & Demo Mode.
            </p>
          </div>
          <div className="rounded-xl bg-navy-800/80 border border-white/10 p-4">
            <ShieldCheck className="w-5 h-5 text-violet-400 mb-2" />
            <h3 className="text-sm font-semibold">Enterprise RBAC & Isolation</h3>
            <p className="text-xs text-slate-400 mt-1">
              Enforced backend API authorization, audit logging, and restricted recording access.
            </p>
          </div>
        </div>
      </div>

      {/* Right Login & Demo Switcher */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md space-y-6">
          <div className="enterprise-card p-8">
            <h2 className="text-xl font-bold text-navy-900">Sign in to MY CONNECT</h2>
            <p className="text-xs text-slate-500 mt-1">
              Enter your enterprise credentials to access your role workspace.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="enterprise-input pl-10"
                    placeholder="name@myconnect.io"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="enterprise-input pl-10"
                    placeholder="••••••••"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="enterprise-btn-primary w-full py-2.5"
              >
                {submitting ? 'Authenticating...' : 'Sign In'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* Demo Accounts Panel */}
          <div className="enterprise-card p-5 bg-slate-50/70">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-navy-900">
                Hackathon Demo Accounts
              </span>
              <span className="text-[11px] font-mono text-slate-500">Pass: Connect@123</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleQuickFill(acc.email)}
                  className="text-left p-3 rounded-xl bg-white border border-slate-200 hover:border-electric-500 hover:shadow-sm transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${acc.badge}`}>
                      {acc.role}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] font-medium text-navy-900 truncate">{acc.email}</p>
                  <p className="mt-0.5 text-[10px] text-slate-500 line-clamp-1">{acc.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
