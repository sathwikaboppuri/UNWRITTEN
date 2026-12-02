import { useEffect, useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Image as ImageIcon } from 'lucide-react';

const ALL_SCENES = [
  { id: 'bg-01', src: '/backgrounds/bg-01.jpg', label: 'Threshold' },
  { id: 'bg-02', src: '/backgrounds/bg-02.jpg', label: 'Diverging Roads' },
  { id: 'bg-03', src: '/backgrounds/bg-03.jpg', label: 'Parallel Worlds' },
  { id: 'bg-04', src: '/backgrounds/bg-04.jpg', label: 'Reality Tree' },
  { id: 'bg-05', src: '/backgrounds/bg-05.jpg', label: 'Dialogue' },
  { id: 'bg-06', src: '/backgrounds/bg-06.jpg', label: 'Voice Core' },
  { id: 'bg-07', src: '/backgrounds/bg-07.jpg', label: 'Regret Mirror' },
  { id: 'bg-08', src: '/backgrounds/bg-08.jpg', label: 'Memory Matrix' },
  { id: 'bg-09', src: '/backgrounds/bg-09.jpg', label: 'Resonance' },
  { id: 'bg-10', src: '/backgrounds/bg-10.jpg', label: 'Echo Wave' },
  { id: 'bg-11', src: '/backgrounds/bg-11.jpg', label: 'Future Self' },
  { id: 'bg-12', src: '/backgrounds/bg-12.jpg', label: 'Observatory' },
  { id: 'bg-13', src: '/backgrounds/bg-13.jpg', label: 'Timelines' },
];

function getContextualIndex(pathname: string, tab: string | null): number {
  if (pathname === '/') return 0; // bg-01
  if (pathname.startsWith('/auth')) return 1; // bg-02
  if (pathname === '/dashboard') return 12; // bg-13
  if (pathname === '/explore/new') return 5; // bg-06
  if (pathname === '/settings') return 11; // bg-12
  if (pathname.startsWith('/explorations/')) {
    switch (tab) {
      case 'chat':
        return 10; // bg-11
      case 'branches':
        return 3; // bg-04
      case 'echoes':
        return 9; // bg-10
      case 'mirror':
        return 6; // bg-07
      case 'futures':
      default:
        return 2; // bg-03
    }
  }
  return 0;
}

export function AtmosphericBackdrop() {
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const tab = searchParams.get('tab');

  const contextualIdx = useMemo(() => getContextualIndex(pathname, tab), [pathname, tab]);
  const [manualOffset, setManualOffset] = useState(0);
  const [autoOffset, setAutoOffset] = useState(0);

  // Reset offset when switching pages/tabs so each section starts on its curated image
  useEffect(() => {
    setManualOffset(0);
    setAutoOffset(0);
  }, [contextualIdx]);

  // Gently cycle across the 13 scenes every 22s (skipped if user prefers reduced motion)
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const timer = window.setInterval(() => {
      setAutoOffset((prev) => (prev + 1) % ALL_SCENES.length);
    }, 22000);
    return () => window.clearInterval(timer);
  }, []);

  const activeIdx = (contextualIdx + manualOffset + autoOffset) % ALL_SCENES.length;
  const activeScene = ALL_SCENES[activeIdx];

  return (
    <>
      <div className="fixed inset-0 -z-20 overflow-hidden bg-[#060913] pointer-events-none" aria-hidden="true">
        {ALL_SCENES.map((scene, idx) => (
          <img
            key={scene.id}
            src={scene.src}
            alt=""
            loading={idx === activeIdx ? 'eager' : 'lazy'}
            className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-1000 ease-in-out ${
              idx === activeIdx ? 'opacity-100 scale-[1.02]' : 'opacity-0 scale-100'
            }`}
            style={{ transitionProperty: 'opacity, transform', transitionDuration: '1200ms' }}
          />
        ))}

        {/* Atmospheric Midnight-Navy / Violet / Electric-Blue Scrim for Readability */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 85% 65% at 50% 25%, rgba(10, 15, 32, 0.56) 0%, rgba(6, 9, 19, 0.78) 65%, rgba(6, 9, 19, 0.92) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(160deg, rgba(139, 92, 246, 0.14) 0%, rgba(6, 9, 19, 0.25) 45%, rgba(56, 189, 248, 0.12) 100%)',
          }}
        />
      </div>

      {/* Subtle Bottom-Right Scene Switcher Pill */}
      <button
        type="button"
        onClick={() => setManualOffset((prev) => (prev + 1) % ALL_SCENES.length)}
        title={`Background: ${activeScene.label} (${activeIdx + 1}/${ALL_SCENES.length}) — click to cycle`}
        className="fixed bottom-4 right-4 z-30 hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] bg-[#080d1d]/80 hover:bg-[#0f172a]/90 text-slate-300 hover:text-white border border-white/15 backdrop-blur-md transition cursor-pointer shadow-lg"
      >
        <ImageIcon className="h-3 w-3 text-sky-300" />
        <span>{activeScene.label}</span>
        <span className="text-slate-500 font-mono">
          {activeIdx + 1}/{ALL_SCENES.length}
        </span>
      </button>
    </>
  );
}
