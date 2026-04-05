import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { AppLayout } from '../components/layout/AppLayout';
import { Spinner } from '../components/ui/Spinner';
import { ErrorBoundary } from '../components/common/ErrorBoundary';
import { useAppDispatch, useAppSelector } from '../hooks/useAppDispatch';
import { setCredentials, clearAuth } from '../store/authSlice';
import { useSocket } from '../hooks/useSocket';

// Lazy-loaded pages for code splitting
const LoginForm = lazy(() =>
  import('../features/auth/components/LoginForm').then((m) => ({ default: m.LoginForm })),
);
const RegisterForm = lazy(() =>
  import('../features/auth/components/RegisterForm').then((m) => ({ default: m.RegisterForm })),
);
const DashboardPage = lazy(() =>
  import('../features/dashboard/components/DashboardPage').then((m) => ({ default: m.DashboardPage })),
);
const VideoLibrary = lazy(() =>
  import('../features/videos/components/VideoLibrary').then((m) => ({ default: m.VideoLibrary })),
);
const UploadForm = lazy(() =>
  import('../features/videos/components/UploadForm').then((m) => ({ default: m.UploadForm })),
);
const VideoPlayer = lazy(() =>
  import('../features/videos/components/VideoPlayer').then((m) => ({ default: m.VideoPlayer })),
);

const PageLoader = () => (
  <div className="flex items-center justify-center min-h-screen bg-surface">
    <Spinner size="lg" />
  </div>
);

function AuthInitializer({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const { isLoading } = useAppSelector((s) => s.auth);

  useEffect(() => {
    // Attempt silent token refresh on app load to restore session
    fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'include' })
      .then((r) => {
        if (!r.ok) throw new Error('Refresh failed');
        return r.json() as Promise<{ data?: { accessToken: string; user: { _id: string; email: string; firstName: string; lastName: string; role: 'viewer' | 'editor' | 'admin'; tenantId: string; isActive: boolean; lastLoginAt: string | null; createdAt: string; updatedAt: string } } }>;
      })
      .then((data) => {
        if (data.data?.accessToken && data.data.user) {
          dispatch(setCredentials({ user: data.data.user, accessToken: data.data.accessToken }));
        } else {
          dispatch(clearAuth());
        }
      })
      .catch(() => {
        dispatch(clearAuth());
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (isLoading) return <PageLoader />;
  return <>{children}</>;
}

function SocketProvider({ children }: { children: React.ReactNode }) {
  useSocket();
  return <>{children}</>;
}

export function AppRouter() {
  return (
    <AuthInitializer>
      <SocketProvider>
        <ErrorBoundary>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* Public routes */}
              <Route path="/login" element={<LoginForm />} />
              <Route path="/register" element={<RegisterForm />} />

              {/* Protected layout routes */}
              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/videos" element={<VideoLibrary />} />
                  <Route path="/videos/:id" element={<VideoPlayer />} />
                  {/* Editor/Admin only */}
                  <Route
                    path="/upload"
                    element={
                      <ProtectedRoute requiredRoles={['editor', 'admin']} />
                    }
                  >
                    <Route index element={<UploadForm />} />
                  </Route>
                </Route>
              </Route>

              {/* Default redirects */}
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </SocketProvider>
    </AuthInitializer>
  );
}
