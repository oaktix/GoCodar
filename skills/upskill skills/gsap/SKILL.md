---
name: gsap
description: Complete reference and best practices for GreenSock Animation Platform (GSAP 3) in Next.js and React. Covers timelines, scroll-driven triggers, spring physics, staggers, and micro-interactions.
---

# GSAP (GreenSock Animation Platform) — Master Integration Skill

Repository: https://github.com/greensock/gsap

## 1. Core Concepts & Overview

GSAP (GreenSock Animation Platform) is the industry standard for high-performance JavaScript web animations. It delivers 60fps animations across all browsers without jank or layout thrashing.

### Key Capabilities
- **`gsap.to(target, vars)`**: Animate from current state to destination state.
- **`gsap.from(target, vars)`**: Animate from starting state to current layout state.
- **`gsap.fromTo(target, fromVars, toVars)`**: Animate precisely between two distinct states.
- **`gsap.timeline()`**: Sequence multiple animations with sub-millisecond precision, scrubbing, pausing, and reversing.
- **`gsap.context()`**: Essential for React/Next.js cleanup and preventing memory leaks or duplicate animation instances during fast refreshes and SSR hydration.

---

## 2. React / Next.js Integration Pattern

Always use `useRef` and `useLayoutEffect` / `useEffect` with `gsap.context()` for automatic cleanup:

```tsx
"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

export function AnimatedCard({ children }: { children: React.ReactNode }) {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // gsap.context ensures all animations inside are scoped to cardRef and cleaned up
    const ctx = gsap.context(() => {
      gsap.from(".anim-item", {
        opacity: 0,
        y: 20,
        stagger: 0.08,
        duration: 0.6,
        ease: "power3.out",
      });
    }, cardRef);

    return () => ctx.revert(); // Clean up on unmount
  }, []);

  return (
    <div ref={cardRef} className="p-4 rounded-3xl bg-card border border-line">
      {children}
    </div>
  );
}
```

---

## 3. High-Value E-Commerce Micro-Interactions

### A. Magnetic Hover Button
```tsx
export function MagneticButton({ children }: { children: React.ReactNode }) {
  const btnRef = useRef<HTMLButtonElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const { clientX, clientY, currentTarget } = e;
    const { left, top, width, height } = currentTarget.getBoundingClientRect();
    const x = (clientX - (left + width / 2)) * 0.3;
    const y = (clientY - (top + height / 2)) * 0.3;

    gsap.to(btnRef.current, { x, y, duration: 0.3, ease: "power2.out" });
  };

  const handleMouseLeave = () => {
    gsap.to(btnRef.current, { x: 0, y: 0, duration: 0.6, ease: "elastic.out(1, 0.4)" });
  };

  return (
    <button
      ref={btnRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="px-5 py-2.5 rounded-2xl bg-accent text-white font-black shadow-md"
    >
      {children}
    </button>
  );
}
```

### B. Number Counter / Cart GMV Count-Up
```tsx
export function AnimatedCounter({ value }: { value: number }) {
  const countRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const obj = { val: 0 };
    const tween = gsap.to(obj, {
      val: value,
      duration: 1.2,
      ease: "power2.out",
      onUpdate: () => {
        if (countRef.current) {
          countRef.current.innerText = `£${obj.val.toFixed(2)}`;
        }
      },
    });
    return () => tween.kill();
  }, [value]);

  return <span ref={countRef} className="font-mono font-black" />;
}
```

---

## 4. Best Practices for Mobile Web & PWA
1. **Never animate expensive layout properties** (`width`, `height`, `top`, `left`). Always animate GPU-accelerated transforms: `x`, `y`, `scale`, `rotation`, and `opacity`.
2. **Honor User Motion Preferences:** Always respect `prefers-reduced-motion`:
   ```ts
   if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
     gsap.globalTimeline.timeScale(100); // Instantly finishes
   }
   ```
3. **Keep durations between 0.25s and 0.5s** on mobile screens to ensure the application feels snappy, native, and responsive.
