import { useEffect } from 'react';

export function applyNovuUnits() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const width = document.documentElement.clientWidth || window.innerWidth || 1440;
  const height = window.innerHeight || 900;
  const mobile = width <= 820;
  const u = mobile ? Math.min(width / 390, 1.45) : width / 1440;
  const n = mobile ? Math.min(width / 390, 1.3) : Math.min(width / 1440, height / 760);
  const root = document.documentElement;
  root.style.setProperty('--nv-vw', `${width}px`);
  root.style.setProperty('--nv-u', `${u}px`);
  root.style.setProperty('--nv-n', `${n}px`);
}

/** Keeps the Novu design units (--nv-u = frame px, --nv-n = nav px) in sync. */
export default function useNovuUnits() {
  useEffect(() => {
    applyNovuUnits();
    const onChange = () => applyNovuUnits();
    window.addEventListener('resize', onChange);
    window.addEventListener('orientationchange', onChange);
    return () => {
      window.removeEventListener('resize', onChange);
      window.removeEventListener('orientationchange', onChange);
    };
  }, []);
}
