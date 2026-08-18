'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export type ThemePreset = 'OCEAN' | 'EMBER' | 'FOREST' | 'TEAL';
export type ColorMode = 'system' | 'dark' | 'light';

interface ThemeContextType {
  theme: ThemePreset;
  mode: ColorMode;
  resolvedMode: 'dark' | 'light';
  setTheme: (theme: ThemePreset) => void;
  setMode: (mode: ColorMode) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const PRESET_COLORS: Record<ThemePreset, { primary: string; hover: string; lightBg: string; darkBg: string }> = {
  OCEAN: { primary: '#2997ff', hover: '#0077ed', lightBg: '#e0f2fe', darkBg: '#1e3a8a20' },
  EMBER: { primary: '#f59e0b', hover: '#d97706', lightBg: '#fef3c7', darkBg: '#78350f20' },
  FOREST: { primary: '#10b981', hover: '#059669', lightBg: '#d1fae5', darkBg: '#064e3b20' },
  TEAL: { primary: '#06b6d4', hover: '#0891b2', lightBg: '#cffafe', darkBg: '#164e6320' },
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreset>('OCEAN');
  const [mode, setModeState] = useState<ColorMode>('system');
  const [resolvedMode, setResolvedMode] = useState<'dark' | 'light'>('dark');

  // Load saved preferences from localStorage on mount
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('gocodar_theme') as ThemePreset;
      const savedMode = localStorage.getItem('gocodar_mode') as ColorMode;
      if (savedTheme && PRESET_COLORS[savedTheme]) setThemeState(savedTheme);
      if (savedMode) setModeState(savedMode);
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

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-mode', mode);

    // Apply color mode classes strictly
    if (resolvedMode === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
      root.style.setProperty('--bg-primary', '#000000');
      root.style.setProperty('--bg-surface', '#121215');
      root.style.setProperty('--bg-card', '#1c1c1e');
      root.style.setProperty('--text-primary', '#f5f5f7');
      root.style.setProperty('--text-secondary', '#86868b');
      root.style.setProperty('--border-color', 'rgba(255, 255, 255, 0.1)');
    } else {
      root.classList.add('light');
      root.classList.remove('dark');
      root.style.setProperty('--bg-primary', '#ffffff');
      root.style.setProperty('--bg-surface', '#f8fafc');
      root.style.setProperty('--bg-card', '#f1f5f9');
      root.style.setProperty('--text-primary', '#0f172a');
      root.style.setProperty('--text-secondary', '#64748b');
      root.style.setProperty('--border-color', '#e2e8f0');
    }

    // Apply active preset CSS variables sitewide
    const color = PRESET_COLORS[theme];
    root.style.setProperty('--accent-color', color.primary);
    root.style.setProperty('--accent-hover', color.hover);
    root.style.setProperty('--accent-bg', resolvedMode === 'dark' ? color.darkBg : color.lightBg);
  }, [theme, mode, resolvedMode]);

  const setTheme = (t: ThemePreset) => {
    setThemeState(t);
    try {
      localStorage.setItem('gocodar_theme', t);
    } catch {}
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
