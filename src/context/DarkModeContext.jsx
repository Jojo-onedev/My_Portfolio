import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

// eslint-disable-next-line react-refresh/only-export-components
export const DarkModeContext = createContext();

const STORAGE_KEY = 'portfolio-theme';

function getInitialTheme() {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // localStorage indisponible (navigation privée) → on continue
  }
  return 'dark'; // Le design du portfolio est sombre par défaut
}

export const DarkModeProvider = ({ children }) => {
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.classList.toggle('light', theme === 'light');
    root.style.colorScheme = theme;
    // Barre d'outils mobile : suit le thème
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#19050a' : '#f4f4f6');
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Silent
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
  }, []);

  // Alias conservé pour la compatibilité avec l'ancien code
  const toggleDarkMode = toggleTheme;
  const isDarkMode = theme === 'dark';

  return (
    <DarkModeContext.Provider value={{ theme, isDarkMode, toggleTheme, toggleDarkMode, setTheme }}>
      {children}
    </DarkModeContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useDarkMode = () => useContext(DarkModeContext);
