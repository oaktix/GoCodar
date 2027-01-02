'use client';

// BlurText — GSAP word/letter reveal with a blur fade-in once the element scrolls into view.
// Respects prefers-reduced-motion by rendering the text immediately without animation.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { gsap } from 'gsap';

type AnimateBy = 'words' | 'chars';
type Direction = 'top' | 'bottom' | 'left' | 'right';

interface BlurTextProps {
  text?: string;
  delay?: number;
  className?: string;
  animateBy?: AnimateBy;
  direction?: Direction;
  threshold?: number;
  rootMargin?: string;
  stepDuration?: number;
  onAnimationComplete?: () => void;
}

// useLayoutEffect avoids a flash of un-blurred text on the client; fall back to useEffect on the server.
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getOffset(direction: Direction): { x?: number; y?: number } {
  switch (direction) {
    case 'top':
      return { y: -30 };
    case 'bottom':
      return { y: 30 };
    case 'left':
      return { x: -30 };
    case 'right':
      return { x: 30 };
  }
}

export default function BlurText({
  text = '',
  delay = 100,
  className = '',
  animateBy = 'words',
  direction = 'top',
  threshold = 0.1,
  rootMargin = '0px',
  stepDuration = 0.35,
  onAnimationComplete,
}: BlurTextProps) {
  const elements = useMemo(
    () => (animateBy === 'words' ? text.split(' ') : text.split('')),
    [text, animateBy]
  );
  const ref = useRef<HTMLSpanElement>(null);
  const onCompleteRef = useRef(onAnimationComplete);

  useEffect(() => {
    onCompleteRef.current = onAnimationComplete;
  });

  useIsomorphicLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;

    // Reduced motion: leave the text as rendered (fully visible) and report completion immediately.
    if (prefersReducedMotion()) {
      onCompleteRef.current?.();
      return;
    }

    const pieces = Array.from(root.querySelectorAll<HTMLSpanElement>('[data-blur-piece]'));
    if (pieces.length === 0) return;

    // Paused tween: fromTo with immediateRender sets the hidden start state before first paint.
    const tween = gsap.fromTo(
      pieces,
      { ...getOffset(direction), filter: 'blur(10px)', opacity: 0 },
      {
        x: 0,
        y: 0,
        filter: 'blur(0px)',
        opacity: 1,
        duration: stepDuration,
        ease: 'power3.out',
        stagger: delay / 1000,
        paused: true,
        onComplete: () => {
          // Drop inline filter/transform so the final text is not left on its own compositing layer.
          gsap.set(pieces, { clearProps: 'filter,transform' });
          onCompleteRef.current?.();
        },
      }
    );

    let observer: IntersectionObserver | undefined;
    if (typeof IntersectionObserver === 'undefined') {
      tween.play();
    } else {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            tween.play();
            observer?.disconnect();
          }
        },
        { threshold, rootMargin }
      );
      observer.observe(root);
    }

    return () => {
      observer?.disconnect();
      tween.kill();
    };
  }, [text, animateBy, direction, delay, stepDuration, threshold, rootMargin]);

  return (
    <span ref={ref} className={`inline ${className}`} aria-label={text}>
      {elements.map((el, i) => (
        <span
          key={`${i}-${el}`}
          data-blur-piece
          className="inline-block will-change-[filter,opacity,transform]"
        >
          {el}
          {animateBy === 'words' && i < elements.length - 1 ? '\u00a0' : ''}
        </span>
      ))}
    </span>
  );
}
