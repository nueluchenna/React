import { useEffect, useState } from 'react';
import App from './App';
import { LandingPage } from './components/LandingPage';
import { AdminDashboard } from './components/admin/AdminDashboard';

const SEEN_KEY = 'techvocab_landing_seen';

function isAdminHash(): boolean {
  return window.location.hash === '#/admin';
}

function shouldShowLanding(): boolean {
  if (isAdminHash()) return false;

  // Always skip landing page if opening a shared Class Room invite link (?room=CODE)
  const params = new URLSearchParams(window.location.search);
  if (params.get('room')) return false;

  // Visit /#/welcome anytime to view the landing page again
  if (window.location.hash === '#/welcome') return true;

  try {
    return !localStorage.getItem(SEEN_KEY);
  } catch {
    return false;
  }
}

export default function Root() {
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
    if (window.location.hash === '#/welcome' || window.location.hash === '#/admin') {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo(0, 0);
    setIsAdminView(false);
    setShowLanding(false);
  };

  if (isAdminView) {
    return <AdminDashboard onBackToApp={openApp} />;
  }

  return showLanding ? <LandingPage onOpenApp={openApp} /> : <App />;
}
