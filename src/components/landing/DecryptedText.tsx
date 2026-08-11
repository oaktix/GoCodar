'use client';

// DecryptedText — from react-bits.dev, ported to TypeScript
// Characters scramble with random glyphs before revealing the real text.
import { useEffect, useState, useRef, useCallback } from 'react';

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789@#$%*!';

interface DecryptedTextProps {
  text: string;
  speed?: number;
  maxIterations?: number;
  characters?: string;
  className?: string;
  encryptedClassName?: string;
  animateOn?: 'hover' | 'view';
  sequential?: boolean;
}

export default function DecryptedText({
  text,
  speed = 40,
  maxIterations = 8,
  characters = CHARS,
  className = '',
  encryptedClassName = 'text-[#86868b]',
  animateOn = 'hover',
  sequential = true,
}: DecryptedTextProps) {
  const [displayText, setDisplayText] = useState(text);
  const [revealedSet, setRevealedSet] = useState<Set<number>>(new Set());
  const [isDecrypted, setIsDecrypted] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const containerRef = useRef<HTMLSpanElement>(null);
  const chars = characters.split('');

  const shuffle = useCallback(
    (original: string, revealed: Set<number>) =>
      original
        .split('')
        .map((ch, i) => {
          if (ch === ' ') return ' ';
          if (revealed.has(i)) return original[i];
          return chars[Math.floor(Math.random() * chars.length)];
        })
        .join(''),
    [chars]
  );

  const startAnimation = useCallback(() => {
    let iteration = 0;
    let pointer = 0;
    const revealed = new Set<number>();
    setIsDecrypted(false);

    if (intervalRef.current) clearInterval(intervalRef.current);

    intervalRef.current = setInterval(() => {
      if (sequential) {
        if (pointer < text.length) {
          revealed.add(pointer++);
        }
      }
      setRevealedSet(new Set(revealed));
      setDisplayText(shuffle(text, revealed));

      if (++iteration >= maxIterations * text.length || revealed.size === text.length) {
        clearInterval(intervalRef.current!);
        setDisplayText(text);
        setIsDecrypted(true);
      }
    }, speed);
  }, [text, speed, maxIterations, sequential, shuffle]);

  const stopAnimation = useCallback(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setDisplayText(text);
    setIsDecrypted(true);
  }, [text]);

  useEffect(() => {
    if (animateOn === 'view') {
      const el = containerRef.current;
      if (!el) return;
      const obs = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            startAnimation();
            obs.disconnect();
          }
        },
        { threshold: 0.2 }
      );
      obs.observe(el);
      return () => obs.disconnect();
    }
  }, [animateOn, startAnimation]);

  useEffect(() => () => { if (intervalRef.current) clearInterval(intervalRef.current); }, []);

  return (
    <span
      ref={containerRef}
      className={`inline-block ${className}`}
      onMouseEnter={animateOn === 'hover' ? startAnimation : undefined}
      onMouseLeave={animateOn === 'hover' ? stopAnimation : undefined}
      aria-label={text}
    >
      {displayText.split('').map((ch, i) => (
        <span
          key={i}
          className={
            ch !== text[i] && !isDecrypted
              ? encryptedClassName
              : ''
          }
        >
          {ch}
        </span>
      ))}
    </span>
  );
}
