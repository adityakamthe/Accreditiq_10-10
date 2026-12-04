import React from 'react';
import { Provider, useSelector } from 'react-redux';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, Link } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { store } from '@/store';
import DashboardShell from '@/components/layout/DashboardShell';
import DashboardPage from '@/pages/DashboardPage';
import LoginPage from '@/pages/LoginPage';
import SetupPage from '@/pages/SetupPage';
import LandingPage from '@/pages/LandingPage';
import ScopeSelectionPage from '@/pages/ScopeSelectionPage';
import FirstLoginPasswordChangePage from '@/pages/FirstLoginPasswordChangePage';
import MfaChallengePage from '@/pages/MfaChallengePage';
import GoogleCallbackPage from '@/pages/GoogleCallbackPage';
import FacultyDashboardPage from '@/pages/FacultyDashboardPage';
import AdminPage from '@/pages/AdminPage';
import ExecDashboardPage from '@/pages/ExecDashboardPage';
import MessagesPage from '@/pages/MessagesPage';
import PublicSurveyPage from '@/pages/PublicSurveyPage';
import StakeholderPortalPage from '@/pages/StakeholderPortalPage';
import CallRoomModal from '@/components/connect/CallRoomModal';
import CallBar from '@/components/connect/CallBar';
import IncomingCallBanner from '@/components/connect/IncomingCallBanner';
import AIChatBot from '@/components/layout/AIChatBot';
import { selectIsAuthenticated, selectCurrentUser } from '@/store/authSlice';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchInterval: 60_000 } },
});

// Protected route wrapper
function ProtectedRoute({ children, allowedRoles }: { children: React.ReactNode; allowedRoles?: string[] }) {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const user = useSelector(selectCurrentUser);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && user?.role) {
    const norm = user.role.toLowerCase();
    const isAllowed = allowedRoles.map((r) => r.toLowerCase()).includes(norm);
    if (!isAllowed) {
      return (
        <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-12 h-12 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center text-xl font-bold mb-3">
            🚫
          </div>
          <h2 className="text-lg font-bold text-slate-900">Access Denied (403)</h2>
          <p className="text-xs text-slate-500 max-w-sm mt-1 mb-4">
            Your role ({user.role}) is not authorized to access this workspace.
          </p>
          <Link
            to="/select-scope"
            className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-700 transition-colors"
          >
            Return to Scope Selection
          </Link>
        </div>
      );
    }
  }

  return <>{children}</>;
}

// Landing page wrapper that handles navigation
function LandingPageWrapper() {
  const navigate = useNavigate();
  const isAuthenticated = useSelector(selectIsAuthenticated);

  return (
    <LandingPage
      onEnter={() => {
        if (isAuthenticated) {
          navigate('/select-scope');
        } else {
          navigate('/login');
        }
      }}
    />
  );
}

// Login page wrapper
function LoginPageWrapper() {
  const navigate = useNavigate();
  return <LoginPage onBack={() => navigate('/')} />;
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Public Pages */}
      <Route path="/" element={<LandingPageWrapper />} />
      <Route path="/login" element={<LoginPageWrapper />} />
      <Route path="/setup" element={<SetupPage />} />
      <Route path="/first-login" element={<FirstLoginPasswordChangePage />} />
      <Route path="/mfa" element={<MfaChallengePage />} />
      <Route path="/auth/google/callback" element={<GoogleCallbackPage />} />
      <Route path="/survey/:token" element={<PublicSurveyPage />} />
      <Route path="/portal/:portalType/:token" element={<StakeholderPortalPage />} />

      {/* Scope Selection */}
      <Route
        path="/select-scope"
        element={
          <ProtectedRoute>
            <ScopeSelectionPage />
          </ProtectedRoute>
        }
      />

      {/* Executive Leadership Dashboards (Director & Principal) */}
      <Route
        path="/exec"
        element={
          <ProtectedRoute allowedRoles={['director', 'principal', 'platform_admin']}>
            <ExecDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/exec/:nodeId"
        element={
          <ProtectedRoute allowedRoles={['director', 'principal', 'platform_admin']}>
            <ExecDashboardPage />
          </ProtectedRoute>
        }
      />

      {/* Director Portfolio View */}
      <Route
        path="/director/*"
        element={
          <ProtectedRoute allowedRoles={['director', 'platform_admin']}>
            <DashboardShell>
              <DashboardPage />
            </DashboardShell>
          </ProtectedRoute>
        }
      />

      {/* Department Oversight View */}
      <Route
        path="/d/:departmentId/*"
        element={
          <ProtectedRoute allowedRoles={['director', 'coordinator', 'principal', 'hod', 'faculty', 'platform_admin']}>
            <DashboardShell>
              <DashboardPage />
            </DashboardShell>
          </ProtectedRoute>
        }
      />

      {/* Faculty Workspace */}
      <Route
        path="/faculty/*"
        element={
          <ProtectedRoute allowedRoles={['faculty', 'hod', 'coordinator', 'principal']}>
            <DashboardShell>
              <FacultyDashboardPage />
            </DashboardShell>
          </ProtectedRoute>
        }
      />

      {/* Platform Admin Console */}
      <Route
        path="/admin/*"
        element={
          <ProtectedRoute allowedRoles={['platform_admin', 'admin']}>
            <DashboardShell>
              <AdminPage />
            </DashboardShell>
          </ProtectedRoute>
        }
      />

      {/* Standard Dashboard Route */}
      <Route
        path="/dashboard/*"
        element={
          <ProtectedRoute>
            <DashboardShell>
              <DashboardPage />
            </DashboardShell>
          </ProtectedRoute>
        }
      />

      {/* AccreditIQ Connect Full-Page Messages */}
      <Route
        path="/messages"
        element={
          <ProtectedRoute>
            <MessagesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/messages/:conversationId"
        element={
          <ProtectedRoute>
            <MessagesPage />
          </ProtectedRoute>
        }
      />

      {/* Catch-all Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function GlobalFloatingAssistants() {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  if (!isAuthenticated) return null;
  return <AIChatBot />;
}

export default function App() {
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AppRoutes />
          <GlobalFloatingAssistants />
          <CallRoomModal />
          <CallBar />
          <IncomingCallBanner />
        </BrowserRouter>
      </QueryClientProvider>
    </Provider>
  );
}
