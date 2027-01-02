import { useEffect, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useMatch, useParams } from 'react-router-dom';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { Loader2 } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { useRoomStore } from '@/store/useRoomStore';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/LoginPage';
import { LobbyPage } from '@/pages/LobbyPage';
import { RoomPage } from '@/pages/RoomPage';
import { LegalPage } from '@/pages/LegalPage';
import { AdminUsagePage } from '@/pages/AdminUsagePage';
import { RoomInvitePreview } from '@/components/RoomInvitePreview';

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
          : 'fixed -left-[9999px] top-0 w-px h-px opacity-0 pointer-events-none overflow-hidden'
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
  );
}
