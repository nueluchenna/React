import { Component, useEffect, type ErrorInfo, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useMatch, useParams } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useRoomStore } from '@/store/useRoomStore';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { LobbyPage } from '@/pages/LobbyPage';
import { RoomPage } from '@/pages/RoomPage';
import { LegalPage } from '@/pages/LegalPage';
import { AdminUsagePage } from '@/pages/AdminUsagePage';
import { RoomInvitePreview } from '@/components/RoomInvitePreview';

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('THD StudyRoom UI error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white text-[#0B1221] flex items-center justify-center p-5">
          <div className="bg-[#F4F6F9] rounded-3xl max-w-md w-full p-7 text-center space-y-4">
            <AlertCircle className="w-8 h-8 text-[#BE123C] mx-auto" />
            <h1 className="text-xl font-display font-extrabold text-[#0B1221]">
              Something interrupted the page
            </h1>
            <p className="text-sm text-[#526077] leading-relaxed">
              Reloading takes you straight back to the study lobby while keeping your account
              signed in.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                window.location.assign('/');
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Back to Lobby
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

function FullScreenLoader() {
  return (
    <div className="min-h-screen bg-white text-[#0B1221] flex items-center justify-center">
      <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-full bg-[#F4F6F9] text-xs font-semibold text-[#526077]">
        <Loader2 className="w-4 h-4 animate-spin text-[#2563EB]" />
        Loading THD StudyRoom...
      </div>
    </div>
  );
}

function HomeRoute() {
  const { user, initialized } = useAuthStore();
  if (!initialized) return <FullScreenLoader />;
  return user ? <LobbyPage /> : <LandingPage />;
}

function RoomRoute() {
  const { slug } = useParams<{ slug: string }>();
  const { user, initialized } = useAuthStore();
  if (!initialized) return <FullScreenLoader />;
  if (!user) return <RoomInvitePreview slug={slug ?? 'pomodoro-50-10'} />;
  // Rendered persistently by PersistentRoomHost so PiP stays alive while browsing the Lobby
  return null;
}

function PersistentRoomHost() {
  const roomMatch = useMatch('/room/:slug');
  const { user, initialized } = useAuthStore();
  const preJoinConfig = useRoomStore((s) => s.preJoinConfig);

  if (!initialized || !user) return null;

  const routeSlug = roomMatch?.params.slug ?? null;
  const activeSlug = routeSlug ?? preJoinConfig?.roomSlug ?? null;
  if (!activeSlug) return null;

  const isVisible = Boolean(routeSlug);

  return (
    <div
      className={
        isVisible
          ? 'contents'
          : 'fixed -left-[9999px] top-0 w-[640px] h-[360px] opacity-0 pointer-events-none overflow-hidden'
      }
      aria-hidden={!isVisible}
    >
      <RoomPage roomSlug={activeSlug} isBackgrounded={!isVisible} />
    </div>
  );
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, initialized } = useAuthStore();
  if (!initialized) return <FullScreenLoader />;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RedirectIfAuthed({ children }: { children: ReactNode }) {
  const { user, initialized } = useAuthStore();
  if (!initialized) return <FullScreenLoader />;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  const initAuth = useAuthStore((s) => s.initAuth);

  useEffect(() => {
    const unsubscribe = initAuth();
    return unsubscribe;
  }, [initAuth]);

  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <PersistentRoomHost />
        <Routes>
          <Route path="/" element={<HomeRoute />} />
          <Route path="/welcome" element={<LandingPage />} />
          <Route
            path="/login"
            element={
              <RedirectIfAuthed>
                <LoginPage />
              </RedirectIfAuthed>
            }
          />
          <Route path="/room/:slug" element={<RoomRoute />} />
          <Route
            path="/admin"
            element={
              <RequireAuth>
                <AdminUsagePage />
              </RequireAuth>
            }
          />
          <Route path="/impressum" element={<LegalPage variant="impressum" />} />
          <Route path="/datenschutz" element={<LegalPage variant="datenschutz" />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Analytics />
        <SpeedInsights />
      </BrowserRouter>
    </AppErrorBoundary>
  );
}
