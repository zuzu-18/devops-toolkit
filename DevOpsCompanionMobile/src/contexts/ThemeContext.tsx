import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type Theme = 'light' | 'dark' | 'system';

export interface ThemeColors {
  // Background colors
  background: string;
  surface: string;
  card: string;
  
  // Text colors
  text: string;
  textSecondary: string;
  textMuted: string;
  
  // Primary colors
  primary: string;
  primaryDark: string;
  primaryLight: string;
  
  // Accent colors
  accent: string;
  accentDark: string;
  accentLight: string;
  
  // Status colors
  success: string;
  warning: string;
  error: string;
  info: string;
  
  // Border colors
  border: string;
  borderLight: string;
  
  // Shimmer colors
  shimmerBase: string;
  shimmerHighlight: string;
  
  // Modal colors
  modalBackground: string;
  modalOverlay: string;
  
  // Button colors
  buttonPrimary: string;
  buttonSecondary: string;
  buttonDanger: string;
  buttonDisabled: string;
  
  // Input colors
  inputBackground: string;
  inputBorder: string;
  inputText: string;
  inputPlaceholder: string;
}

const lightColors: ThemeColors = {
  // Background colors
  background: '#F5F5F5',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  
  // Text colors
  text: '#1A1A1A',
  textSecondary: '#666666',
  textMuted: '#999999',
  
  // Primary colors
  primary: '#007AFF',
  primaryDark: '#0056CC',
  primaryLight: '#4DA6FF',
  
  // Accent colors
  accent: '#34C759',
  accentDark: '#28A745',
  accentLight: '#5DD579',
  
  // Status colors
  success: '#34C759',
  warning: '#FF9500',
  error: '#FF3B30',
  info: '#007AFF',
  
  // Border colors
  border: '#E0E0E0',
  borderLight: '#F0F0F0',
  
  // Shimmer colors
  shimmerBase: '#E0E0E0',
  shimmerHighlight: '#FFFFFF',
  
  // Modal colors
  modalBackground: '#FFFFFF',
  modalOverlay: 'rgba(0, 0, 0, 0.5)',
  
  // Button colors
  buttonPrimary: '#007AFF',
  buttonSecondary: '#F2F2F7',
  buttonDanger: '#FF3B30',
  buttonDisabled: '#C7C7CC',
  
  // Input colors
  inputBackground: '#FFFFFF',
  inputBorder: '#E0E0E0',
  inputText: '#1A1A1A',
  inputPlaceholder: '#999999',
};

const darkColors: ThemeColors = {
  // Background colors
  background: '#000000',
  surface: '#1C1C1E',
  card: '#2C2C2E',
  
  // Text colors
  text: '#FFFFFF',
  textSecondary: '#EBEBF5',
  textMuted: '#8E8E93',
  
  // Primary colors
  primary: '#0A84FF',
  primaryDark: '#0056CC',
  primaryLight: '#4DA6FF',
  
  // Accent colors
  accent: '#30D158',
  accentDark: '#28A745',
  accentLight: '#5DD579',
  
  // Status colors
  success: '#30D158',
  warning: '#FF9F0A',
  error: '#FF453A',
  info: '#0A84FF',
  
  // Border colors
  border: '#38383A',
  borderLight: '#48484A',
  
  // Shimmer colors
  shimmerBase: '#3A3A3C',
  shimmerHighlight: '#48484A',
  
  // Modal colors
  modalBackground: '#1C1C1E',
  modalOverlay: 'rgba(0, 0, 0, 0.7)',
  
  // Button colors
  buttonPrimary: '#0A84FF',
  buttonSecondary: '#48484A',
  buttonDanger: '#FF453A',
  buttonDisabled: '#48484A',
  
  // Input colors
  inputBackground: '#1C1C1E',
  inputBorder: '#38383A',
  inputText: '#FFFFFF',
  inputPlaceholder: '#8E8E93',
};

interface ThemeContextType {
  theme: Theme;
  colors: ThemeColors;
  isDark: boolean;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_STORAGE_KEY = '@theme_preference';

interface ThemeProviderProps {
  children: ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  const systemColorScheme = useColorScheme();
  const [theme, setThemeState] = useState<Theme>('system');
  const [isDark, setIsDark] = useState(false);

  // Load saved theme preference
  useEffect(() => {
    const loadTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem(THEME_STORAGE_KEY);
        if (savedTheme && ['light', 'dark', 'system'].includes(savedTheme)) {
          setThemeState(savedTheme as Theme);
        }
      } catch (error) {
        console.error('Failed to load theme preference:', error);
      }
    };
    loadTheme();
  }, []);

  // Update dark mode based on theme preference
  useEffect(() => {
    const updateDarkMode = () => {
      if (theme === 'system') {
        setIsDark(systemColorScheme === 'dark');
      } else {
        setIsDark(theme === 'dark');
      }
    };
    updateDarkMode();
  }, [theme, systemColorScheme]);

  const setTheme = async (newTheme: Theme) => {
    try {
      setThemeState(newTheme);
      await AsyncStorage.setItem(THEME_STORAGE_KEY, newTheme);
    } catch (error) {
      console.error('Failed to save theme preference:', error);
    }
  };

  const toggleTheme = () => {
    const newTheme = isDark ? 'light' : 'dark';
    setTheme(newTheme);
  };

  const colors = isDark ? darkColors : lightColors;

  const value: ThemeContextType = {
    theme,
    colors,
    isDark,
    setTheme,
    toggleTheme,
  };

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

export default ThemeContext;
