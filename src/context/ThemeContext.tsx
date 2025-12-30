import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, ReactNode } from 'react';
import { useColorScheme, AccessibilityInfo } from 'react-native';
import { getColors, ColorScheme } from '../theme/colors';

interface ThemeContextValue {
  colorScheme: ColorScheme;
  colors: ReturnType<typeof getColors>;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (scheme: ColorScheme) => void;
  chillMode: boolean;
  setChillMode: (enabled: boolean) => void;
  muted: boolean;
  setMuted: (enabled: boolean) => void;
  reducedMotion: boolean;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

interface ThemeProviderProps {
  children: ReactNode;
}

export function ThemeProvider({ children }: ThemeProviderProps) {
  const systemScheme = useColorScheme();
  const [colorScheme, setColorScheme] = useState<ColorScheme>('dark'); // Dark mode first
  const [chillMode, setChillMode] = useState(false);
  const [muted, setMuted] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Initialize with system preference but default to dark
  useEffect(() => {
    // We prefer dark mode, but respect system preference if explicitly light
    if (systemScheme === 'light') {
      // Still default to dark for this app
      setColorScheme('dark');
    }
  }, [systemScheme]);

  // Check system reduced motion preference
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReducedMotion);
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReducedMotion
    );
    return () => subscription.remove();
  }, []);

  // Memoize derived values
  const colors = useMemo(() => getColors(colorScheme), [colorScheme]);
  const isDark = colorScheme === 'dark';

  // Memoize callbacks to prevent unnecessary re-renders
  const toggleTheme = useCallback(() => {
    setColorScheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const setTheme = useCallback((scheme: ColorScheme) => {
    setColorScheme(scheme);
  }, []);

  const handleSetChillMode = useCallback((enabled: boolean) => {
    setChillMode(enabled);
  }, []);

  const handleSetMuted = useCallback((enabled: boolean) => {
    setMuted(enabled);
  }, []);

  // Memoize the entire context value to prevent unnecessary re-renders
  const value = useMemo<ThemeContextValue>(() => ({
    colorScheme,
    colors,
    isDark,
    toggleTheme,
    setTheme,
    chillMode,
    setChillMode: handleSetChillMode,
    muted,
    setMuted: handleSetMuted,
    reducedMotion,
  }), [colorScheme, colors, isDark, toggleTheme, setTheme, chillMode, handleSetChillMode, muted, handleSetMuted, reducedMotion]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}
