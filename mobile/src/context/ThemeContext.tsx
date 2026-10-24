import React, { createContext, useContext, useState, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform, useColorScheme, Appearance, ColorSchemeName } from 'react-native';
import { lightColors, darkColors, ThemeColors } from '../constants/colors';

export type ThemePreference = 'system' | 'light' | 'dark';

interface ThemeContextType {
  themePreference: ThemePreference;
  theme: 'light' | 'dark';
  isDark: boolean;
  colors: ThemeColors;
  setThemePreference: (pref: ThemePreference) => Promise<void>;
  toggleTheme: () => void;
  setTheme: (mode: 'light' | 'dark') => Promise<void>;
}

const THEME_KEY = 'miniledger_theme_preference';

const ThemeContext = createContext<ThemeContextType>({
  themePreference: 'system',
  theme: 'dark',
  isDark: true,
  colors: darkColors,
  setThemePreference: async () => {},
  toggleTheme: () => {},
  setTheme: async () => {}
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const hookColorScheme = useColorScheme();
  const [systemScheme, setSystemScheme] = useState<'light' | 'dark'>(() => {
    const initial = Appearance.getColorScheme() || hookColorScheme;
    return initial === 'dark' ? 'dark' : 'light';
  });
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>('system');

  // Listen to Appearance changes on native and web
  useEffect(() => {
    const updateScheme = (scheme: ColorSchemeName | null | undefined) => {
      setSystemScheme(scheme === 'dark' ? 'dark' : 'light');
    };

    // Update with initial scheme
    updateScheme(Appearance.getColorScheme() || hookColorScheme);

    const subscription = Appearance.addChangeListener(({ colorScheme }) => {
      updateScheme(colorScheme);
    });

    // Also support web prefers-color-scheme media query if available
    let mediaQuery: MediaQueryList | null = null;
    let mediaListener: ((e: MediaQueryListEvent) => void) | null = null;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.matchMedia) {
      mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      updateScheme(mediaQuery.matches ? 'dark' : 'light');
      mediaListener = (e: MediaQueryListEvent) => {
        updateScheme(e.matches ? 'dark' : 'light');
      };
      if (mediaQuery.addEventListener) {
        mediaQuery.addEventListener('change', mediaListener);
      } else if (mediaQuery.addListener) {
        mediaQuery.addListener(mediaListener);
      }
    }

    return () => {
      subscription.remove();
      if (mediaQuery && mediaListener) {
        if (mediaQuery.removeEventListener) {
          mediaQuery.removeEventListener('change', mediaListener);
        } else if (mediaQuery.removeListener) {
          mediaQuery.removeListener(mediaListener);
        }
      }
    };
  }, [hookColorScheme]);

  useEffect(() => {
    const loadTheme = async () => {
      try {
        let stored: string | null = null;
        if (Platform.OS === 'web') {
          if (typeof localStorage !== 'undefined') {
            stored = localStorage.getItem(THEME_KEY);
          }
        } else {
          stored = await SecureStore.getItemAsync(THEME_KEY);
        }
        if (stored === 'system' || stored === 'light' || stored === 'dark') {
          setThemePreferenceState(stored);
        }
      } catch (err) {
        console.warn('[Theme] Could not load stored theme preference:', err);
      }
    };
    loadTheme();
  }, []);

  const setThemePreference = async (pref: ThemePreference) => {
    setThemePreferenceState(pref);
    try {
      if (Platform.OS === 'web') {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(THEME_KEY, pref);
        }
      } else {
        await SecureStore.setItemAsync(THEME_KEY, pref);
      }
    } catch (err) {
      console.warn('[Theme] Could not save theme preference:', err);
    }
  };

  const setTheme = async (mode: 'light' | 'dark') => {
    await setThemePreference(mode);
  };

  const isDark =
    themePreference === 'system'
      ? systemScheme === 'dark'
      : themePreference === 'dark';

  const effectiveTheme: 'light' | 'dark' = isDark ? 'dark' : 'light';
  const currentColors = isDark ? darkColors : lightColors;

  const toggleTheme = () => {
    const next = isDark ? 'light' : 'dark';
    setThemePreference(next);
  };

  return (
    <ThemeContext.Provider
      value={{
        themePreference,
        theme: effectiveTheme,
        isDark,
        colors: currentColors,
        setThemePreference,
        toggleTheme,
        setTheme
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
