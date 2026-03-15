// src/context/ThemeContext.jsx
import { createContext, useContext, useEffect, useState, useCallback } from 'react';

const Ctx = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('fh_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch { return 'light'; }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    try { localStorage.setItem('fh_theme', theme); } catch {}
  }, [theme]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const fn = (e) => {
      if (!localStorage.getItem('fh_theme')) setTheme(e.matches ? 'dark' : 'light');
    };
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);

  const toggle  = useCallback(() => setTheme(t => t === 'dark' ? 'light' : 'dark'), []);
  const setDark = useCallback(() => setTheme('dark'), []);
  const setLight= useCallback(() => setTheme('light'), []);
  const setAuto = useCallback(() => {
    localStorage.removeItem('fh_theme');
    setTheme(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }, []);

  return (
    <Ctx.Provider value={{ theme, isDark: theme === 'dark', toggle, setDark, setLight, setAuto }}>
      {children}
    </Ctx.Provider>
  );
}

export const useTheme = () => useContext(Ctx);
