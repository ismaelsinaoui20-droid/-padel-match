/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#13231A',
    background: '#F4F7F1',
    backgroundElement: '#FFFFFF',
    backgroundSelected: '#E6FFB0',
    textSecondary: '#5C6B61',
    primary: '#9FE000',
    primaryStrong: '#7CB300',
    textOnPrimary: '#102415',
    border: '#E1E8DA',
    danger: '#C8423A',
    accent: '#E5540F',
  },
  dark: {
    text: '#F2F6FF',
    background: '#0A0F1C',
    backgroundElement: '#131B2E',
    backgroundSelected: '#1D2A12',
    textSecondary: '#8D9BB5',
    primary: '#C6FF3D',
    primaryStrong: '#C6FF3D',
    textOnPrimary: '#0A1200',
    border: '#243049',
    danger: '#FF6B6B',
    accent: '#FF6B2C',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

/** Police d'affiche : gros titres condensés, italique, majuscules (web : Barlow Condensed). */
export const DisplayFont = Platform.select({
  web: 'var(--font-display)',
  default: undefined,
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
