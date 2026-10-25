---
name: react-bits
description: Master collection of interactive animations and visual components from React Bits (by DavidHDev). Covers spotlight cards, shimmering borders, gradient glows, magnet interactions, and animated text.
---

# React Bits — Creative UI & Animation Patterns Skill

Repository: https://github.com/DavidHDev/react-bits

## 1. Overview & Aesthetic Principles

React Bits is an open-source library of animated, interactive, and customizable React components built for modern web applications that want to make an unforgettable visual impression.

### Key Philosophy
- **Subtle Luxury:** Micro-animations should feel intentional, refined, and organic — never distracting or overwhelming.
- **Glass & Light Physics:** Utilization of dynamic radial gradients tracking mouse/touch cursors to simulate physical spotlights, glossy finishes, and metallic shimmers.
- **Performance First:** Pure CSS and GPU transforms (`translate3d`, `opacity`, `transform`) ensuring fluid 60fps execution on mobile viewports.

---

## 2. Signature Components

### A. Spotlight Card (Interactive Glow on Hover/Touch)

Creates a subtle, luminous radial glow that follows the user's cursor across food dish cards or vendor banners:

```tsx
"use client";

import { useRef, useState } from "react";

export function SpotlightCard({
  children,
  className = "",
  spotlightColor = "rgba(0, 194, 90, 0.15)",
}: {
  children: React.ReactNode;
  className?: string;
  spotlightColor?: string;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [opacity, setOpacity] = useState(0);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setPosition({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setOpacity(1)}
      onMouseLeave={() => setOpacity(0)}
      className={`relative overflow-hidden rounded-3xl border border-line bg-card p-5 transition-all ${className}`}
    >
      {/* Dynamic Cursor Spotlight Overlay */}
      <div
        className="pointer-events-none absolute -inset-px transition-opacity duration-300"
        style={{
          opacity,
          background: `radial-gradient(400px circle at ${position.x}px ${position.y}px, ${spotlightColor}, transparent 70%)`,
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
```

---

### B. Shimmer Badge (Live Deal / Flash Coupon Highlight)

Adds a soft, continuous metallic shimmer traveling across promo badges:

```tsx
export function ShimmerBadge({ text }: { text: string }) {
  return (
    <span className="relative inline-flex items-center overflow-hidden rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider text-white bg-slate-900 border border-emerald-500/30">
      <span className="relative z-10">{text}</span>
      {/* Traveling Shimmer Lightbeam */}
      <span className="absolute inset-0 -translate-x-full animate-[shimmer_2.5s_infinite] bg-gradient-to-r from-transparent via-emerald-400/30 to-transparent pointer-events-none" />
    </span>
  );
}
```

---

### C. Animated Gradient Text (Hero Headlines)

```tsx
export function GradientText({ children }: { children: React.ReactNode }) {
  return (
    <span className="bg-gradient-to-r from-[#00c25a] via-[#ffb600] to-[#00c25a] bg-[200%_auto] bg-clip-text text-transparent animate-gradient font-black">
      {children}
    </span>
  );
}
```

---

### D. Rolling Counter (Live Orders & GMV Ticker)

```tsx
"use client";

import { useEffect, useState } from "react";

export function RollingNumber({ target }: { target: number }) {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    let start = 0;
    const duration = 1200; // ms
    const stepTime = 20;
    const totalSteps = duration / stepTime;
    const increment = target / totalSteps;

    const timer = setInterval(() => {
      start += increment;
      if (start >= target) {
        setCurrent(target);
        clearInterval(timer);
      } else {
        setCurrent(Math.floor(start));
      }
    }, stepTime);

    return () => clearInterval(timer);
  }, [target]);

  return <span className="font-mono font-black tabular-nums">{current}</span>;
}
```

---

## 3. Recommended Tailwind Keyframes (`tailwind.config.js`)

To enable seamless animations for these components, include the following in your Tailwind configuration:

```js
theme: {
  extend: {
    keyframes: {
      shimmer: {
        '0%': { transform: 'translateX(-100%)' },
        '100%': { transform: 'translateX(100%)' },
      },
      gradient: {
        '0%, 100%': { backgroundPosition: '0% 50%' },
        '50%': { backgroundPosition: '100% 50%' },
      },
    },
    animation: {
      shimmer: 'shimmer 2.5s infinite',
      gradient: 'gradient 6s ease infinite',
    },
  },
}
```
