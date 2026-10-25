---
name: lenis
description: Master guide for Lenis smooth scroll by Darkroom Engineering in Next.js and React applications. Covers momentum scrolling, virtual scroll synchronization, mobile responsiveness, and GSAP integration.
---

# Lenis Smooth Scroll — Master Integration Skill

Repository: https://github.com/darkroomengineering/lenis

## 1. Overview & Core Philosophy

Lenis is a lightweight, robust, high-performance smooth scrolling library designed to standardize momentum and scroll inertia across browsers, trackpads, and mobile devices without hijacking native accessibility.

Unlike legacy smooth-scrollers that break sticky positioning and native browser features, Lenis preserves:
- Native `position: sticky` and `position: fixed`
- Standard keyboard tab navigation and focus outlines
- Anchor links (`#target`) and browser back/forward history scroll restoration
- Zero layout thrashing

---

## 2. Next.js 14 App Router Implementation

### Provider Pattern (`components/SmoothScrollProvider.tsx`)

```tsx
"use client";

import { useEffect, useRef, ReactNode } from "react";
import Lenis from "lenis";

export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    // 1. Initialize Lenis instance
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), // Exponential ease-out
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      wheelMultiplier: 1.0,
      touchMultiplier: 1.5,
    });

    lenisRef.current = lenis;

    // 2. RequestAnimationFrame ticker loop
    let rafId: number;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    // 3. Cleanup on unmount
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  return <>{children}</>;
}
```

---

## 3. Integrating Lenis with GSAP ScrollTrigger

When coordinating scroll-driven GSAP timelines with Lenis, synchronizing the ticker ensures pixel-perfect alignment without frame lag:

```tsx
import gsap from "gsap";
import ScrollTrigger from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

const lenis = new Lenis();

// Update ScrollTrigger on every Lenis scroll tick
lenis.on("scroll", ScrollTrigger.update);

// Direct GSAP ticker to drive Lenis
gsap.ticker.add((time) => {
  lenis.raf(time * 1000);
});

// Disable GSAP lag smoothing to maintain lockstep sync
gsap.ticker.lagSmoothing(0);
```

---

## 4. Programmatic Scroll Controls

Lenis provides intuitive programmatic navigation with customizable easing and offsets (perfect for scrolling to specific dishes, category anchors, or reviews):

```ts
// Scroll to top of page
lenis.scrollTo(0, { duration: 1.0, immediate: false });

// Scroll to specific element with header offset
lenis.scrollTo("#reviews-section", {
  offset: -80, // Compensates for sticky AppHeader
  duration: 1.4,
  lock: true,  // Temporarily prevents user wheel while transitioning
});
```

---

## 5. Mobile & Modal Best Practices
- **Modal Lock:** When a modal or mobile drawer opens, stop Lenis to avoid background scrolling:
  ```ts
  lenis.stop(); // Stops scroll listener
  lenis.start(); // Resumes when modal closes
  ```
- **Nested Scrollables:** Add the attribute `data-lenis-prevent` to scrollable containers inside modals, chat threads, or horizontal chip lists so Lenis doesn't swallow nested scroll events.
