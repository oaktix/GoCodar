'use client';

import { useEffect, useRef, useState } from 'react';

export type FigureTheme = 'home' | 'overview' | 'how-it-works' | 'features' | 'faq';

// ─── Contextual SVG shapes per page theme ──────────────────────────────────

const FIGURES: Record<FigureTheme, Array<{ svg: React.ReactNode; color: string; size: number }>> = {
  home: [
    {
      color: '#2997ff',
      size: 52,
      svg: (
        // Code brackets  < / >
        <svg viewBox="0 0 52 52" fill="none" xmlns="http://www.w3.org/2000/svg">
          <polyline points="18,12 6,26 18,40" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
          <polyline points="34,12 46,26 34,40" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
          <line x1="30" y1="10" x2="22" y2="42" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
        </svg>
      ),
    },
    {
      color: '#30d158',
      size: 44,
      svg: (
        // Git commit node
        <svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="22" cy="22" r="8" stroke="currentColor" strokeWidth="3"/>
          <line x1="22" y1="4" x2="22" y2="14" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
          <line x1="22" y1="30" x2="22" y2="40" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
          <circle cx="22" cy="22" r="3.5" fill="currentColor"/>
        </svg>
      ),
    },
    {
      color: '#ff9f0a',
      size: 48,
      svg: (
        // Rocket / launch icon (abstract)
        <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M24 6 C24 6 36 10 36 26 L24 42 L12 26 C12 10 24 6 24 6Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/>
          <circle cx="24" cy="20" r="4" stroke="currentColor" strokeWidth="2.5"/>
          <line x1="16" y1="30" x2="10" y2="40" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          <line x1="32" y1="30" x2="38" y2="40" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        </svg>
      ),
    },
    {
      color: '#bf5af2',
      size: 40,
      svg: (
        // Mobile phone frame
        <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="8" y="2" width="24" height="36" rx="5" stroke="currentColor" strokeWidth="2.5"/>
          <circle cx="20" cy="34" r="2" stroke="currentColor" strokeWidth="1.8"/>
          <line x1="16" y1="6" x2="24" y2="6" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        </svg>
      ),
    },
    {
      color: '#ff6b00',
      size: 46,
      svg: (
        // Hexagonal node (neural/circuit)
        <svg viewBox="0 0 46 46" fill="none" xmlns="http://www.w3.org/2000/svg">
          <polygon points="23,3 41,13 41,33 23,43 5,33 5,13" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/>
          <circle cx="23" cy="23" r="5" stroke="currentColor" strokeWidth="2"/>
          <line x1="23" y1="3" x2="23" y2="18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          <line x1="23" y1="28" x2="23" y2="43" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
      ),
    },
    {
      color: '#64d2ff',
      size: 38,
      svg: (
        // Terminal cursor block
        <svg viewBox="0 0 38 38" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="3" y="3" width="32" height="32" rx="6" stroke="currentColor" strokeWidth="2.5"/>
          <line x1="10" y1="14" x2="18" y2="14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          <line x1="10" y1="20" x2="22" y2="20" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          <rect x="10" y="25" width="7" height="3" rx="1" fill="currentColor" opacity="0.6"/>
        </svg>
      ),
    },
  ],

  overview: [
    {
      color: '#2997ff',
      size: 50,
      svg: (
        // Globe / network
        <svg viewBox="0 0 50 50" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="25" cy="25" r="20" stroke="currentColor" strokeWidth="2.5"/>
          <ellipse cx="25" cy="25" rx="10" ry="20" stroke="currentColor" strokeWidth="2"/>
          <line x1="5" y1="25" x2="45" y2="25" stroke="currentColor" strokeWidth="2"/>
          <line x1="8" y1="15" x2="42" y2="15" stroke="currentColor" strokeWidth="1.5" opacity="0.5"/>
          <line x1="8" y1="35" x2="42" y2="35" stroke="currentColor" strokeWidth="1.5" opacity="0.5"/>
        </svg>
      ),
    },
    {
      color: '#30d158',
      size: 42,
      svg: (
        // Layered stack (architecture layers)
        <svg viewBox="0 0 42 42" fill="none" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="21" cy="12" rx="16" ry="5" stroke="currentColor" strokeWidth="2.5"/>
          <path d="M5,12 L5,22 Q21,27 37,22 L37,12" stroke="currentColor" strokeWidth="2.5"/>
          <path d="M5,22 L5,32 Q21,37 37,32 L37,22" stroke="currentColor" strokeWidth="2"/>
        </svg>
      ),
    },
    {
      color: '#ff9f0a',
      size: 44,
      svg: (
        // API connection arrows
        <svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="3" y="8" width="14" height="10" rx="3" stroke="currentColor" strokeWidth="2.5"/>
          <rect x="27" y="26" width="14" height="10" rx="3" stroke="currentColor" strokeWidth="2.5"/>
          <path d="M17,13 L27,13 L27,31" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          <polyline points="24,28 27,31 30,28" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      ),
    },
    {
      color: '#bf5af2',
      size: 38,
      svg: (
        // Shield (security)
        <svg viewBox="0 0 38 38" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M19,4 L34,10 L34,22 C34,30 19,36 19,36 C19,36 4,30 4,22 L4,10 Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/>
          <polyline points="13,19 17,23 25,15" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      ),
    },
  ],

  'how-it-works': [
    {
      color: '#2997ff',
      size: 50,
      svg: (
        // Gear / process cog
        <svg viewBox="0 0 50 50" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="25" cy="25" r="8" stroke="currentColor" strokeWidth="2.5"/>
          {[0,45,90,135,180,225,270,315].map((deg, i) => (
            <rect
              key={i}
              x="23" y="4" width="4" height="8" rx="1.5"
              stroke="currentColor" strokeWidth="1.5"
              transform={`rotate(${deg} 25 25)`}
            />
          ))}
        </svg>
      ),
    },
    {
      color: '#30d158',
      size: 46,
      svg: (
        // Loop arrows (auto build-fix)
        <svg viewBox="0 0 46 46" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M23,8 A15,15 0 1,1 8,23" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
          <polyline points="4,18 8,23 13,18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
          <circle cx="23" cy="23" r="4" fill="currentColor" opacity="0.6"/>
        </svg>
      ),
    },
    {
      color: '#ff9f0a',
      size: 44,
      svg: (
        // Test tube / QA
        <svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M16,6 L16,28 C16,34 28,34 28,28 L28,6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
          <line x1="14" y1="14" x2="30" y2="14" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          <circle cx="20" cy="31" r="2" fill="currentColor" opacity="0.5"/>
          <circle cx="25" cy="29" r="1.5" fill="currentColor" opacity="0.4"/>
        </svg>
      ),
    },
    {
      color: '#ff6b00',
      size: 40,
      svg: (
        // Pipeline / flow nodes
        <svg viewBox="0 0 50 30" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="7" cy="15" r="5" stroke="currentColor" strokeWidth="2"/>
          <circle cx="25" cy="15" r="5" stroke="currentColor" strokeWidth="2"/>
          <circle cx="43" cy="15" r="5" stroke="currentColor" strokeWidth="2"/>
          <line x1="12" y1="15" x2="20" y2="15" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          <line x1="30" y1="15" x2="38" y2="15" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          <circle cx="7" cy="15" r="2" fill="currentColor"/>
          <circle cx="25" cy="15" r="2" fill="currentColor"/>
        </svg>
      ),
    },
    {
      color: '#64d2ff',
      size: 42,
      svg: (
        // AI brain / neural dot
        <svg viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
          <ellipse cx="22" cy="18" rx="14" ry="12" stroke="currentColor" strokeWidth="2.5"/>
          <line x1="22" y1="30" x2="22" y2="40" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
          <line x1="14" y1="36" x2="30" y2="36" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
          <circle cx="17" cy="16" r="2.5" fill="currentColor" opacity="0.7"/>
          <circle cx="27" cy="16" r="2.5" fill="currentColor" opacity="0.7"/>
          <path d="M17,21 Q22,25 27,21" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        </svg>
      ),
    },
  ],

  features: [
    {
      color: '#2997ff',
      size: 50,
      svg: (
        // Lock / BYOK encryption
        <svg viewBox="0 0 46 52" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="5" y="22" width="36" height="26" rx="6" stroke="currentColor" strokeWidth="2.5"/>
          <path d="M13,22 L13,14 A10,10 0 0,1 33,14 L33,22" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
          <circle cx="23" cy="34" r="4" stroke="currentColor" strokeWidth="2.5"/>
          <line x1="23" y1="38" x2="23" y2="43" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
        </svg>
      ),
    },
    {
      color: '#30d158',
      size: 46,
      svg: (
        // Memory chip
        <svg viewBox="0 0 46 46" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="10" y="10" width="26" height="26" rx="4" stroke="currentColor" strokeWidth="2.5"/>
          <rect x="16" y="16" width="14" height="14" rx="2" stroke="currentColor" strokeWidth="2"/>
          {[0,1,2].map(i => (
            <line key={i} x1={15 + i*8} y1="4" x2={15 + i*8} y2="10" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          ))}
          {[0,1,2].map(i => (
            <line key={i} x1={15 + i*8} y1="36" x2={15 + i*8} y2="42" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          ))}
          {[0,1,2].map(i => (
            <line key={i} x1="4" y1={15 + i*8} x2="10" y2={15 + i*8} stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          ))}
          {[0,1,2].map(i => (
            <line key={i} x1="36" y1={15 + i*8} x2="42" y2={15 + i*8} stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          ))}
        </svg>
      ),
    },
    {
      color: '#ff9f0a',
      size: 48,
      svg: (
        // Deploy cloud up arrow
        <svg viewBox="0 0 48 44" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12,30 A12,12 0 1,1 36,30 L38,30 A8,8 0 1,0 30,22 A12,12 0 0,0 12,30Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/>
          <line x1="24" y1="40" x2="24" y2="24" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
          <polyline points="18,30 24,24 30,30" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      ),
    },
    {
      color: '#bf5af2',
      size: 42,
      svg: (
        // Theme palette / color circles
        <svg viewBox="0 0 42 42" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="21" cy="21" r="18" stroke="currentColor" strokeWidth="2.5"/>
          <circle cx="14" cy="16" r="4" fill="#ff6b00" opacity="0.9"/>
          <circle cx="28" cy="16" r="4" fill="#30d158" opacity="0.9"/>
          <circle cx="21" cy="27" r="4" fill="#2997ff" opacity="0.9"/>
          <circle cx="14" cy="27" r="3" fill="#bf5af2" opacity="0.7"/>
          <circle cx="28" cy="27" r="3" fill="#ff9f0a" opacity="0.7"/>
        </svg>
      ),
    },
  ],

  faq: [
    {
      color: '#2997ff',
      size: 50,
      svg: (
        // Chat speech bubble
        <svg viewBox="0 0 50 46" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M6,6 L44,6 Q48,6 48,10 L48,30 Q48,34 44,34 L18,34 L8,44 L8,34 L6,34 Q2,34 2,30 L2,10 Q2,6 6,6Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/>
          <circle cx="17" cy="20" r="2.5" fill="currentColor" opacity="0.7"/>
          <circle cx="25" cy="20" r="2.5" fill="currentColor" opacity="0.7"/>
          <circle cx="33" cy="20" r="2.5" fill="currentColor" opacity="0.7"/>
        </svg>
      ),
    },
    {
      color: '#ff9f0a',
      size: 44,
      svg: (
        // Question mark
        <svg viewBox="0 0 40 50" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M8,14 C8,7 32,5 32,18 C32,26 20,26 20,32" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
          <circle cx="20" cy="42" r="3" fill="currentColor"/>
        </svg>
      ),
    },
    {
      color: '#30d158',
      size: 46,
      svg: (
        // Lightbulb (idea / beginner learning)
        <svg viewBox="0 0 42 50" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M21,4 A14,14 0 0,1 35,18 C35,26 29,30 28,36 L14,36 C13,30 7,26 7,18 A14,14 0 0,1 21,4Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/>
          <line x1="15" y1="36" x2="27" y2="36" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
          <line x1="16" y1="40" x2="26" y2="40" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
          <line x1="18" y1="44" x2="24" y2="44" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
          <line x1="21" y1="10" x2="21" y2="16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.5"/>
        </svg>
      ),
    },
    {
      color: '#64d2ff',
      size: 40,
      svg: (
        // Checkbox / done checkmark
        <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="4" y="4" width="32" height="32" rx="7" stroke="currentColor" strokeWidth="2.5"/>
          <polyline points="12,20 18,26 28,14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      ),
    },
    {
      color: '#bf5af2',
      size: 42,
      svg: (
        // Book / documentation
        <svg viewBox="0 0 44 48" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M8,4 L36,4 Q40,4 40,8 L40,44 Q40,48 36,48 L8,48 Q4,48 4,44 L4,8 Q4,4 8,4Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/>
          <line x1="12" y1="16" x2="32" y2="16" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          <line x1="12" y1="22" x2="32" y2="22" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          <line x1="12" y1="28" x2="24" y2="28" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          <line x1="22" y1="4" x2="22" y2="48" stroke="currentColor" strokeWidth="1.5" opacity="0.3"/>
        </svg>
      ),
    },
  ],
};

// ─── Placement layout per figure index (x%, y%, depth scale, float variant, delay) ───
const PLACEMENTS = [
  { x: 6,  y: 12, scale: 1.0,  float: 'float3dA', delay: 0 },
  { x: 88, y: 8,  scale: 0.8,  float: 'float3dB', delay: 1.4 },
  { x: 92, y: 42, scale: 1.1,  float: 'float3dC', delay: 0.7 },
  { x: 4,  y: 55, scale: 0.85, float: 'float3dA', delay: 2.1 },
  { x: 80, y: 72, scale: 0.9,  float: 'float3dB', delay: 0.3 },
  { x: 10, y: 80, scale: 0.75, float: 'float3dC', delay: 1.8 },
];

interface FloatingFiguresProps {
  theme: FigureTheme;
}

export function FloatingFigures({ theme }: FloatingFiguresProps) {
  const glowRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const figureRefs = useRef<(HTMLDivElement | null)[]>([]);
  const mouseRef = useRef({ x: 0, y: 0 });
  const scrollRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const [mounted, setMounted] = useState(false);

  const figures = FIGURES[theme] ?? FIGURES.home;

  useEffect(() => {
    setMounted(true);

    const onMove = (e: MouseEvent) => {
      mouseRef.current = { x: e.clientX, y: e.clientY };
      if (glowRef.current) {
        glowRef.current.style.left = `${e.clientX}px`;
        glowRef.current.style.top  = `${e.clientY}px`;
      }
    };

    const onScroll = () => {
      scrollRef.current = window.scrollY;
    };

    const animateFrame = () => {
      const { x, y } = mouseRef.current;
      const cx = window.innerWidth  / 2;
      const cy = window.innerHeight / 2;

      figureRefs.current.forEach((el, i) => {
        if (!el) return;
        const depth = PLACEMENTS[i]?.scale ?? 1;
        // Cursor parallax — deeper (larger scale) elements move more
        const dx = ((x - cx) / cx) * 22 * depth;
        const dy = ((y - cy) / cy) * 14 * depth;
        // Scroll parallax — staggered vertical drift per figure
        const sy = scrollRef.current * (0.04 + i * 0.012) * (i % 2 === 0 ? -1 : 1);

        el.style.translate = `${dx}px ${dy + sy}px 0px`;
      });

      rafRef.current = requestAnimationFrame(animateFrame);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    rafRef.current = requestAnimationFrame(animateFrame);

    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('scroll', onScroll);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  if (!mounted) return null;

  return (
    <>
      {/* Cursor glow */}
      <div ref={glowRef} className="cursor-glow" aria-hidden="true" />

      {/* Figures scene */}
      <div
        ref={sceneRef}
        className="figures-scene pointer-events-none select-none fixed inset-0 z-0 overflow-hidden"
        aria-hidden="true"
      >
        {figures.map((fig, i) => {
          const p = PLACEMENTS[i % PLACEMENTS.length];
          const dur = 6 + i * 1.3;
          return (
            <div
              key={i}
              ref={el => { figureRefs.current[i] = el; }}
              style={{
                position: 'absolute',
                left: `${p.x}%`,
                top: `${p.y}%`,
                width: fig.size * p.scale,
                height: fig.size * p.scale,
                color: fig.color,
                opacity: 0,
                animation: `
                  ${p.float} ${dur}s ease-in-out ${p.delay}s infinite,
                  pulseGlow   ${dur * 0.6}s ease-in-out ${p.delay * 0.5}s infinite,
                  fadeInUp    0.8s cubic-bezier(0.23,1,0.32,1) ${0.1 + i * 0.12}s forwards
                `,
                willChange: 'transform, opacity',
                transformStyle: 'preserve-3d',
                filter: `drop-shadow(0 0 12px ${fig.color}55)`,
              }}
            >
              {fig.svg}
            </div>
          );
        })}
      </div>
    </>
  );
}
