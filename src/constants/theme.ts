import { Platform } from 'react-native';

// Clean white + Luni's pastel purple. accentDeep is the "3D" bottom edge of buttons; success stays green.
export const Colors = {
  light: {
    text: '#1E1B2E',
    background: '#FBFAFF',
    backgroundElement: '#F1EEFC',
    backgroundSelected: '#E6E0FA',
    textSecondary: '#6F6A85',
    border: '#E6E1F5',
    accent: '#7C5CE0',
    accentDeep: '#5B3FBF',
    accentSoft: '#EDE7FF',
    onAccent: '#FFFFFF',
    success: '#2E9E6B',
    danger: '#D6455D',
    warn: '#C98A12',
  },
  dark: {
    text: '#EEEBFA',
    background: '#13111C',
    backgroundElement: '#1E1B2B',
    backgroundSelected: '#2A2640',
    textSecondary: '#A39DBC',
    border: '#2C2840',
    accent: '#A891F0',
    accentDeep: '#7A62D0',
    accentSoft: '#2A2445',
    onAccent: '#14111F',
    success: '#5FD39B',
    danger: '#F2849A',
    warn: '#F0C060',
  },
} as const;

export const Radius = { card: 20, pill: 999 } as const;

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
