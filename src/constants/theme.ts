import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#F4F7FF',
    background: '#070B14',
    backgroundElement: '#101828',
    backgroundSelected: '#1B2A12',
    textSecondary: '#8D9BB5',
    primary: '#C6FF3D',
    primaryStrong: '#C6FF3D',
    textOnPrimary: '#0A1200',
    border: '#1E2A40',
    danger: '#FF6B6B',
    accent: '#FF7A3D',
  },
  dark: {
    text: '#F4F7FF',
    background: '#070B14',
    backgroundElement: '#101828',
    backgroundSelected: '#1B2A12',
    textSecondary: '#8D9BB5',
    primary: '#C6FF3D',
    primaryStrong: '#C6FF3D',
    textOnPrimary: '#0A1200',
    border: '#1E2A40',
    danger: '#FF6B6B',
    accent: '#FF7A3D',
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
  card: 'rgba(16,24,40,0.72)',
  field: 'rgba(7,11,20,0.6)',
  line: 'rgba(255,255,255,0.08)',
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
