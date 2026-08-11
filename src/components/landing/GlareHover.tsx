'use client';

// GlareHover — from react-bits.dev, ported to TypeScript
// Cards that emit a traveling glare beam on hover, Apple glass style.
import { useRef, useState, useCallback } from 'react';

interface GlareHoverProps {
  children: React.ReactNode;
  className?: string;
  glareColor?: string;
  glareOpacity?: number;
  glareAngle?: number;
  glareSize?: number;
  transitionDuration?: number;
}

export default function GlareHover({
  children,
  className = '',
  glareColor = '#2997ff',
  glareOpacity = 0.15,
  glareAngle = -45,
  glareSize = 300,
  transitionDuration = 600,
}: GlareHoverProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [glarePos, setGlarePos] = useState({ x: '50%', y: '50%', opacity: 0 });

  const onMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setGlarePos({ x: `${x}%`, y: `${y}%`, opacity: glareOpacity });
  }, [glareOpacity]);

  const onMouseLeave = useCallback(() => {
    setGlarePos(p => ({ ...p, opacity: 0 }));
  }, []);

  // Compute rgba from hex
  const hex = glareColor.replace('#', '');
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const rgba = `rgba(${r},${g},${b},${glareOpacity})`;

  return (
    <div
      ref={cardRef}
      className={`relative overflow-hidden ${className}`}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      style={{ willChange: 'transform' }}
    >
      {/* Glare overlay */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 10,
          borderRadius: 'inherit',
          background: `radial-gradient(circle at ${glarePos.x} ${glarePos.y}, ${rgba} 0%, transparent 60%)`,
          opacity: glarePos.opacity,
          transition: `opacity ${transitionDuration}ms ease`,
        }}
      />
      {children}
    </div>
  );
}
