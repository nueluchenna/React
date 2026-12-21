import { useEffect, useState } from 'react';
import App from './App';
import { LandingPage } from './components/LandingPage';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { SharedNoteView } from './components/lectures/SharedNoteView';

const SEEN_KEY = 'techvocab_landing_seen';

function getInitialSharedNoteId(): string | null {
  const params = new URLSearchParams(window.location.search);
  const fromUrl = params.get('note')?.trim();
  if (fromUrl) return fromUrl;

  try {
    const pending = sessionStorage.getItem('klar_pending_note')?.trim();
    if (pending) {
      sessionStorage.removeItem('klar_pending_note');
      const nextUrl = `${window.location.pathname}?note=${encodeURIComponent(pending)}`;
      history.replaceState(null, '', nextUrl);
      return pending;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function isAdminHash(): boolean {
  return window.location.hash === '#/admin';
}

function shouldShowLanding(): boolean {
  if (isAdminHash()) return false;

  // Always skip landing page if opening a shared Class Room or Shared Note link
  const params = new URLSearchParams(window.location.search);
  if (params.get('room') || params.get('note')) return false;

  // Visit /#/welcome anytime to view the landing page again
  if (window.location.hash === '#/welcome') return true;

  try {
    return !localStorage.getItem(SEEN_KEY);
  } catch {
    return false;
  }
}

export default function Root() {
  const [sharedNoteId, setSharedNoteId] = useState<string | null>(getInitialSharedNoteId);
  const [isAdminView, setIsAdminView] = useState<boolean>(isAdminHash);
  const [showLanding, setShowLanding] = useState<boolean>(shouldShowLanding);

  useEffect(() => {
    const onHashChange = () => {
      const admin = isAdminHash();
      setIsAdminView(admin);
      if (!admin && window.location.hash === '#/welcome') {
        setShowLanding(true);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const openApp = () => {
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      // ignore storage errors
    }
    if (sharedNoteId || window.location.search.includes('note=')) {
      history.replaceState(null, '', window.location.pathname);
    } else if (window.location.hash === '#/welcome' || window.location.hash === '#/admin') {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo(0, 0);
    setSharedNoteId(null);
    setIsAdminView(false);
    setShowLanding(false);
  };

  if (sharedNoteId) {
    return <SharedNoteView shareId={sharedNoteId} onOpenApp={openApp} />;
  }

  if (isAdminView) {
    return <AdminDashboard onBackToApp={openApp} />;
  }

  return showLanding ? <LandingPage onOpenApp={openApp} /> : <App />;
}
