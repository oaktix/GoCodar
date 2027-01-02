'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

/** Apple has one accent, so there is one palette. Kept as a type so saved preferences still load. */
export type ThemePreset = 'APPLE';
export type ColorMode = 'system' | 'dark' | 'light';

interface ThemeContextType {
  theme: ThemePreset;
  mode: ColorMode;
  resolvedMode: 'dark' | 'light';
  setTheme: (theme: ThemePreset) => void;
  setMode: (mode: ColorMode) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

/** Action Blue. Dark mode uses Sky Link Blue through the .dark class in globals.css. */
export const PRESET_COLORS: Record<ThemePreset, { primary: string }> = {
  APPLE: { primary: '#0066cc' },
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme] = useState<ThemePreset>('APPLE');
  const [mode, setModeState] = useState<ColorMode>('system');
  const [resolvedMode, setResolvedMode] = useState<'dark' | 'light'>('dark');

  // Load saved preferences from localStorage on mount
  useEffect(() => {
    try {
      const savedMode = localStorage.getItem('gocodar_mode') as ColorMode;
      if (savedMode === 'system' || savedMode === 'dark' || savedMode === 'light') setModeState(savedMode);
    } catch {
      // Ignore localStorage errors
    }
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const updateResolvedMode = () => {
      if (mode === 'system') {
        setResolvedMode(mediaQuery.matches ? 'dark' : 'light');
      } else {
        setResolvedMode(mode);
      }
    };

    updateResolvedMode();
    mediaQuery.addEventListener('change', updateResolvedMode);
    return () => mediaQuery.removeEventListener('change', updateResolvedMode);
  }, [mode]);

  // The colors live in globals.css under .light and .dark. This only switches the class.
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-mode', mode);
    root.classList.toggle('dark', resolvedMode === 'dark');
    root.classList.toggle('light', resolvedMode === 'light');
  }, [theme, mode, resolvedMode]);

  const setTheme = (_t: ThemePreset) => {
    // Single palette: nothing to change.
  };

  const setMode = (m: ColorMode) => {
    setModeState(m);
    try {
      localStorage.setItem('gocodar_mode', m);
    } catch {}
  };

  return (
    <ThemeContext.Provider value={{ theme, mode, resolvedMode, setTheme, setMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
