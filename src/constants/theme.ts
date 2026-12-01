import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#F4F7FF',
    background: '#081329',
    backgroundElement: '#11213F',
    backgroundSelected: '#3A2515',
    textSecondary: '#A3B5D3',
    primary: '#FF8A3D',
    primaryStrong: '#FF8A3D',
    textOnPrimary: '#1F0B00',
    border: '#22375C',
    danger: '#FF5C7A',
    accent: '#FFD23F',
  },
  dark: {
    text: '#F4F7FF',
    background: '#081329',
    backgroundElement: '#11213F',
    backgroundSelected: '#3A2515',
    textSecondary: '#A3B5D3',
    primary: '#FF8A3D',
    primaryStrong: '#FF8A3D',
    textOnPrimary: '#1F0B00',
    border: '#22375C',
    danger: '#FF5C7A',
    accent: '#FFD23F',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: { sans: 'system-ui', serif: 'ui-serif', rounded: 'ui-rounded', mono: 'ui-monospace' },
  default: { sans: 'normal', serif: 'serif', rounded: 'normal', mono: 'monospace' },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

/** Sans moderne (Geist) pour titres et texte. */
export const DisplayFont = Platform.select({ web: 'var(--font-display)', default: undefined });
/** Serif italique (Instrument Serif) pour le mot d'accent dans les titres. */
export const SerifFont = Platform.select({
  web: 'var(--font-serif-accent)',
  ios: 'Georgia-Italic',
  default: 'serif',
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

/** Verre dépoli sombre utilisé par cartes, nav et champs. */
export const Glass = {
  card: 'rgba(17,33,63,0.72)',
  field: 'rgba(8,19,41,0.6)',
  line: 'rgba(255,255,255,0.08)',
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
