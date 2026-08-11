'use client';

// BlurText — from react-bits.dev, ported to TypeScript
// Animates each word (or character) with a blur fade-in on scroll visibility.
import { motion } from 'framer-motion';
import { useEffect, useRef, useState, useMemo } from 'react';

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

const directionOffsets: Record<Direction, Record<string, string | number>> = {
  top:    { filter: 'blur(10px)', opacity: 0, y: -30 },
  bottom: { filter: 'blur(10px)', opacity: 0, y:  30 },
  left:   { filter: 'blur(10px)', opacity: 0, x: -30 },
  right:  { filter: 'blur(10px)', opacity: 0, x:  30 },
};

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
  const [inView, setInView] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold, rootMargin }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [threshold, rootMargin]);

  const fromStyle = directionOffsets[direction];

  return (
    <span ref={ref} className={`inline ${className}`} aria-label={text}>
      {elements.map((el, i) => (
        <motion.span
          key={i}
          initial={fromStyle as any}
          animate={inView ? { filter: 'blur(0px)', opacity: 1, x: 0, y: 0 } : fromStyle as any}
          transition={{
            duration: stepDuration,
            delay: i * (delay / 1000),
            ease: [0.23, 1, 0.32, 1],
          }}
          onAnimationComplete={i === elements.length - 1 ? onAnimationComplete : undefined}
          className="inline-block"
          style={{ willChange: 'filter, opacity, transform' }}
        >
          {el}
          {animateBy === 'words' && i < elements.length - 1 ? '\u00a0' : ''}
        </motion.span>
      ))}
    </span>
  );
}
