import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { lightColors, darkColors, applyThemePalette } from '../theme/colors';

const THEME_STORAGE_KEY = 'egy_shop_theme';

export const ThemeContext = createContext({
  theme: 'light',
  isDark: false,
  colors: lightColors,
  toggleTheme: () => {},
  setTheme: () => {},
});

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();
  const [preference, setPreference] = useState(null); // 'light' | 'dark' | null (follow system)

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((stored) => {
        if (mounted && (stored === 'light' || stored === 'dark')) {
          setPreference(stored);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const resolvedTheme = preference || (systemScheme === 'dark' ? 'dark' : 'light');
  const isDark = resolvedTheme === 'dark';

  // Synchronously update active palette before children render
  applyThemePalette(resolvedTheme);

  const setTheme = (nextTheme) => {
    if (nextTheme === 'light' || nextTheme === 'dark') {
      setPreference(nextTheme);
      AsyncStorage.setItem(THEME_STORAGE_KEY, nextTheme).catch(() => {});
    }
  };

  const toggleTheme = () => {
    const next = isDark ? 'light' : 'dark';
    setTheme(next);
  };

  const value = useMemo(
    () => ({
      theme: resolvedTheme,
      isDark,
      colors: isDark ? darkColors : lightColors,
      toggleTheme,
      setTheme,
    }),
    [resolvedTheme, isDark]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
