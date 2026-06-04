import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAppStore } from '@/store/useAppStore';
import { apiGet } from '@/api/client';
import DashboardLayout from '@/components/layout/DashboardLayout';
import type { User } from '@/types';

import LandingPage from '@/pages/LandingPage';
import LoginPage from '@/pages/LoginPage';
import RegisterPage from '@/pages/RegisterPage';
import DigitizePage from '@/pages/DigitizePage';
import JobsPage from '@/pages/JobsPage';
import JobDetailPage from '@/pages/JobDetailPage';
import SettingsPage from '@/pages/SettingsPage';
import BillingPage from '@/pages/BillingPage';

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { authStatus } = useAppStore();
  const location = useLocation();

  if (authStatus === 'loading') {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="animate-spin h-8 w-8 border-2 border-accent border-t-transparent rounded-full" />
      </div>
    );
  }

  if (authStatus === 'unauthenticated') {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }

  return <>{children}</>;
}

function AuthInitializer({ children }: { children: React.ReactNode }) {
  const { setUser, setAuthStatus, authStatus } = useAppStore();

  useEffect(() => {
    if (authStatus !== 'loading') return;
    apiGet<{ user: User }>('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => setAuthStatus('unauthenticated'));
  }, []);

  return <>{children}</>;
}

export default function App() {
  return (
    <AuthInitializer>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/*"
          element={
            <AuthGuard>
              <DashboardLayout>
                <Routes>
                  <Route path="/digitize" element={<DigitizePage />} />
                  <Route path="/jobs" element={<JobsPage />} />
                  <Route path="/jobs/:jobId" element={<JobDetailPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/billing" element={<BillingPage />} />
                  <Route path="*" element={<Navigate to="/digitize" replace />} />
                </Routes>
              </DashboardLayout>
            </AuthGuard>
          }
        />
      </Routes>
    </AuthInitializer>
  );
}
