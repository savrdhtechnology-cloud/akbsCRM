import { useEffect, useState } from 'react';

export const DESKTOP_WORKSPACE = '(min-width: 1024px)';

// A mobile drawer and desktop sidebar have independent open states.
// Crossing the breakpoint closes the drawer, without discarding desktop preference.
export function useResponsiveSidebar() {
  const [desktop, setDesktop] = useState(() => typeof window !== 'undefined' && (typeof window.matchMedia === 'function' ? window.matchMedia(DESKTOP_WORKSPACE).matches : window.innerWidth >= 1024));
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia(DESKTOP_WORKSPACE);
    const sync = () => { setDesktop(query.matches); setMobileOpen(false); };
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  return [desktop ? desktopOpen : mobileOpen, desktop ? setDesktopOpen : setMobileOpen] as const;
}
