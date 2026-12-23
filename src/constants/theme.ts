import { Platform } from 'react-native';

// Warm paper + ink, one jade accent. Restraint is the design.
export const Colors = {
  light: {
    text: '#1B1A18',
    background: '#F7F5F0',
    backgroundElement: '#EEEBE4',
    backgroundSelected: '#E3DFD6',
    textSecondary: '#6E6B64',
    border: '#E2DED5',
    accent: '#2F6F5E',
    danger: '#A4453A',
    warn: '#A86B12',
  },
  dark: {
    text: '#ECE9E3',
    background: '#10100F',
    backgroundElement: '#1B1B19',
    backgroundSelected: '#262623',
    textSecondary: '#9D9A93',
    border: '#2A2A27',
    accent: '#86BFAA',
    danger: '#E08A7E',
    warn: '#E2B25E',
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
export const MaxContentWidth = 720;
