import { useState } from 'react';
import App from './App.tsx';
import { LandingPage } from './components/LandingPage.tsx';

const SEEN_KEY = 'manni_landing_seen';

function shouldShowLanding(): boolean {
  // Visit /#/welcome any time to see the landing page again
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
