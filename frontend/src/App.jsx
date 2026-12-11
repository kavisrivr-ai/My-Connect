import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CallProvider } from './context/CallContext';
import { AppLayout } from './components/layout/AppLayout';
import { MandatoryDispositionModal } from './components/call/MandatoryDispositionModal';
import { IncomingCallToast } from './components/call/IncomingCallToast';

import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { BranchesPage } from './pages/BranchesPage';
import { BranchDetailPage } from './pages/BranchDetailPage';
import { EmployeesPage } from './pages/EmployeesPage';
import { TeamsPage } from './pages/TeamsPage';
import { LeadsPage } from './pages/LeadsPage';
import { LeadDetailPage } from './pages/LeadDetailPage';
import { CustomersPage } from './pages/CustomersPage';
import { CustomerDetailPage } from './pages/CustomerDetailPage';
import { CallCenterPage } from './pages/CallCenterPage';
import { CallHistoryPage } from './pages/CallHistoryPage';
import { FollowUpsPage } from './pages/FollowUpsPage';
import { RecordingsPage } from './pages/RecordingsPage';
import { SmartInsightsPage } from './pages/SmartInsightsPage';
import { ReportsPage } from './pages/ReportsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { SettingsPage } from './pages/SettingsPage';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading MY CONNECT workspace...
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
};

const AppRoutes = () => {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <LoginPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route
          path="branches"
          element={
            <ProtectedRoute allowedRoles={['super_admin', 'branch_admin']}>
              <BranchesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="branches/:id"
          element={
            <ProtectedRoute allowedRoles={['super_admin', 'branch_admin']}>
              <BranchDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="employees"
          element={
            <ProtectedRoute allowedRoles={['super_admin', 'branch_admin', 'team_leader']}>
              <EmployeesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="teams"
          element={
            <ProtectedRoute allowedRoles={['super_admin', 'branch_admin', 'team_leader']}>
              <TeamsPage />
            </ProtectedRoute>
          }
        />
        <Route path="leads" element={<LeadsPage />} />
        <Route path="leads/:id" element={<LeadDetailPage />} />
        <Route path="customers" element={<CustomersPage />} />
        <Route path="customers/:id" element={<CustomerDetailPage />} />
        <Route path="call-center" element={<CallCenterPage />} />
        <Route path="call-history" element={<CallHistoryPage />} />
        <Route path="follow-ups" element={<FollowUpsPage />} />
        <Route path="recordings" element={<RecordingsPage />} />
        <Route path="smart-insights" element={<SmartInsightsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route
          path="audit-logs"
          element={
            <ProtectedRoute allowedRoles={['super_admin', 'branch_admin', 'team_leader']}>
              <AuditLogsPage />
            </ProtectedRoute>
          }
        />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <CallProvider>
          <Toaster position="top-right" toastOptions={{ duration: 3500 }} />
          <AppRoutes />
          <IncomingCallToast />
          <MandatoryDispositionModal />
        </CallProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
