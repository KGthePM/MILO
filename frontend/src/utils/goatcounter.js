// GoatCounter analytics — SPA helper.
// The base snippet in index.html only counts the initial load; MILO is a
// client-routed SPA, so we count route changes here. `spa: false` tells the
// GoatCounter script not to auto-track pushState (we do it explicitly), and
// count() with `event: false` records a normal pageview. The first location
// is skipped: the async base script already counts the initial page load.
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

export default function GoatCounterTracker() {
  const location = useLocation();
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (window.goatcounter && window.goatcounter.count) {
      window.goatcounter.count({ path: location.pathname, title: document.title, event: false });
    }
  }, [location.pathname]);

  return null;
}
