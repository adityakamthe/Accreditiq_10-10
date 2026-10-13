import { useState, useEffect } from 'react';
import { Provider, useSelector } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { store } from '@/store';
import DashboardShell from '@/components/layout/DashboardShell';
import DashboardPage from '@/pages/DashboardPage';
import LoginPage from '@/pages/LoginPage';
import LandingPage from '@/pages/LandingPage';
import { selectIsAuthenticated } from '@/store/authSlice';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, refetchInterval: 60_000 } },
});

type AppView = 'landing' | 'login' | 'dashboard';

function getInitialView(): AppView {
  // Always clear stale local storage flag so fresh visits land on the Landing Page
  try {
    localStorage.removeItem('accreditiq_has_passed_landing');
  } catch {}

  const hash = window.location.hash.toLowerCase();
  if (hash === '#/dashboard') return 'dashboard';
  if (hash === '#/login') return 'login';
  return 'landing';
}

function AppInner() {
  const [view, setView] = useState<AppView>(getInitialView);
  const isAuthenticated = useSelector(selectIsAuthenticated);

  // Synchronize view state with browser URL hash
  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.toLowerCase();
      if (hash === '#/dashboard') {
        setView('dashboard');
      } else if (hash === '#/login') {
        setView('login');
      } else {
        setView('landing');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Update view when authentication state changes
  useEffect(() => {
    if (isAuthenticated && view === 'login') {
      setView('dashboard');
      window.location.hash = '#/dashboard';
    } else if (!isAuthenticated && view === 'dashboard') {
      setView('landing');
      window.location.hash = '#/';
    }
  }, [isAuthenticated, view]);

  const handleEnterWorkspace = () => {
    if (isAuthenticated) {
      setView('dashboard');
      window.location.hash = '#/dashboard';
    } else {
      setView('login');
      window.location.hash = '#/login';
    }
  };

  const handleBackToLanding = () => {
    setView('landing');
    window.location.hash = '#/';
  };

  if (view === 'landing') {
    return <LandingPage onEnter={handleEnterWorkspace} />;
  }

  if (!isAuthenticated || view === 'login') {
    return <LoginPage onBack={handleBackToLanding} />;
  }

  return (
    <DashboardShell>
      <DashboardPage />
    </DashboardShell>
  );
}

export default function App() {
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <AppInner />
      </QueryClientProvider>
    </Provider>
  );
}
