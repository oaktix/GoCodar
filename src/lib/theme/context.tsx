'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export type ThemePreset = 'EMBER' | 'FOREST' | 'TEAL' | 'OCEAN';
export type ColorMode = 'dark' | 'light';

interface ThemeContextType {
  theme: ThemePreset;
  mode: ColorMode;
  setTheme: (theme: ThemePreset) => void;
  setMode: (mode: ColorMode) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreset>('EMBER');
  const [mode, setModeState] = useState<ColorMode>('dark');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    if (mode === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme, mode]);

  const setTheme = (t: ThemePreset) => setThemeState(t);
  const setMode = (m: ColorMode) => setModeState(m);

  return (
    <ThemeContext.Provider value={{ theme, mode, setTheme, setMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
