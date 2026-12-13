import * as React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { ToastProvider, useToast } from '@/contexts/ToastContext';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { HealthDataProvider } from '@/contexts/HealthDataContext';
import { AppShell } from '@/components/layout/AppShell';
import { AuthPage } from '@/features/auth/AuthPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { WaterPage } from '@/features/water/WaterPage';
import { EyeCarePage } from '@/features/eyecare/EyeCarePage';
import { MedicationPage } from '@/features/medication/MedicationPage';
import { ActivityPage } from '@/features/activity/ActivityPage';
import { SleepPage } from '@/features/sleep/SleepPage';
import { JournalPage } from '@/features/journal/JournalPage';
import { AnalyticsPage } from '@/features/analytics/AnalyticsPage';
import { AssistantPage } from '@/features/assistant/AssistantPage';
import { NotificationsPage } from '@/features/notifications/NotificationsPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { subscribeForegroundPush } from '@/services/messaging';
import { DashboardSkeleton, ErrorState } from '@/components/ui/states';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Lỗi không xác định' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center p-6">
          <div className="max-w-md w-full">
            <ErrorState
              title="Ứng dụng gặp sự cố hiển thị"
              message={this.state.message}
              onRetry={() => window.location.reload()}
            />
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function ForegroundPushBridge() {
  const { toast } = useToast();
  React.useEffect(() => {
    let cleanup = () => {};
    subscribeForegroundPush(({ title, body }) => {
      toast({ title, description: body, variant: 'info' });
    }).then((unsub) => {
      cleanup = unsub;
    });
    return () => cleanup();
  }, [toast]);
  return null;
}

function AuthenticatedRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl p-8">
        <DashboardSkeleton />
      </div>
    );
  }

  if (!user) {
    return <AuthPage />;
  }

  return (
    <HealthDataProvider>
      <ForegroundPushBridge />
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="/water" element={<WaterPage />} />
          <Route path="/eye-care" element={<EyeCarePage />} />
          <Route path="/medication" element={<MedicationPage />} />
          <Route path="/activity" element={<ActivityPage />} />
          <Route path="/sleep" element={<SleepPage />} />
          <Route path="/journal" element={<JournalPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/assistant" element={<AssistantPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HealthDataProvider>
  );
}

export function App() {
  return (
    <AppErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <AuthenticatedRoutes />
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  );
}

export default App;
