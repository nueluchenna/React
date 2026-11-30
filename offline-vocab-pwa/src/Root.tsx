import { useState } from 'react';
import App from './App';
import { LandingPage } from './components/LandingPage';

const SEEN_KEY = 'techvocab_landing_seen';

function shouldShowLanding(): boolean {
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
  const [showLanding, setShowLanding] = useState<boolean>(shouldShowLanding);

  const openApp = () => {
    try {
      localStorage.setItem(SEEN_KEY, '1');
    } catch {
      // ignore storage errors
    }
    if (window.location.hash === '#/welcome') {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo(0, 0);
    setShowLanding(false);
  };

  return showLanding ? <LandingPage onOpenApp={openApp} /> : <App />;
}
