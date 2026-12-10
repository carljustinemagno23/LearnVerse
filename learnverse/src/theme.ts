import type { ViewStyle } from 'react-native';

const baseTheme = {
  colors: {
    bg: '#4F5CC4',
    bgTop: '#5060BB',
    bgBottom: '#4553A6',
    panel: '#8FE3CF',
    panelRim: '#1B1B2F',
    panelInset: '#C9F2E6',
    text: '#F8EC55',
    textOutline: '#2A1055',
    goConfirm: '#8FE3CF',
    goConfirmDark: '#4C9F8F',
    playNext: '#B9A6FF',
    playNextDark: '#7B61C8',
    rewardStar: '#FFC93C',
    rewardStarDark: '#D98E10',
    settingsSecondary: '#FF8A3D',
    settingsSecondaryDark: '#C9561A',
    closeError: '#FF5A5F',
    closeErrorDark: '#C2343A',
    locked: '#8A7FB0',
    lockedDark: '#5F5585',
    lexiOrange: '#F4A950',
    cream: '#FFF6D6',
    ink: '#231660',
    white: '#C9F2E6',
    mint: '#7FE3C8',
    coral: '#F4A25C',
    violet: '#B9A6FF',
    sky: '#8EC5FF',
    lilac: '#BBA6FF',
    pink: '#FF9CC2',
    yellow: '#FFD23F',
    yellowBorder: '#1B1B2F',
    orange: '#FFA63D',
    orangeShadow: '#F59A23',
    purple: '#6B3FD1',
    muted: '#4A3A8A',
  },
  fonts: {
    regular: 'Fredoka_500Medium',
    medium: 'Fredoka_500Medium',
    semiBold: 'Fredoka_700Bold',
    bold: 'Fredoka_700Bold',
  },
  radius: {
    button: 16,
    panel: 20,
    tile: 18,
    pill: 20,
    card: 26,
    bigButton: 28,
  },
  /** Every chunky outline uses this width. */
  borderWidth: 3,
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
  },
  shadow: {
    button: { offsetX: 0, offsetY: 4, blur: 0, color: 'transparent' },
    panel: { offsetX: 0, offsetY: 4, blur: 8, color: 'rgba(0,0,0,0.3)' },
  },
  buttonVariants: {
    green: { bg: '#8FE3CF', darkEdge: '#4C9F8F' },
    blue: { bg: '#B9A6FF', darkEdge: '#7B61C8' },
    yellow: { bg: '#F8EC55', darkEdge: '#C9A82D' },
    orange: { bg: '#FF8A3D', darkEdge: '#C9561A' },
    red: { bg: '#FF5A5F', darkEdge: '#C2343A' },
    locked: { bg: '#8A7FB0', darkEdge: '#5F5585' },
  },
  layout: {
    maxContentWidth: 480,
    horizontalPadding: 16,
    minTouchTarget: 48,
    baseWidth: 390,
    minScale: 0.85,
    maxScale: 1.2,
    maxFontScale: 1.2,
  },
  animation: {
    pressScale: 0.95,
    pressTranslateY: 3,
    springDamping: 14,
    springStiffness: 240,
  },
  background: {
    maxDecorObjects: 6,
    decorOpacity: 0.3,
    starCount: 30,
  },
} as const;

export const FREDOKA_BOLD_FONT_FAMILY = 'Fredoka_700Bold';
export const FREDOKA_MEDIUM_FONT_FAMILY = 'Fredoka_500Medium';
export const FREDOKA_REGULAR_FONT_FAMILY = 'Fredoka_400Regular';

export const cartoonTextStyles = {
  outline: {
    fontWeight: '700' as const,
  },
  simple: {
    fontWeight: '500' as const,
  },
};

// Spread colors at top level for backward compatibility
const colors = baseTheme.colors;
export const theme = {
  ...baseTheme,
  ...colors,
  // Backward compatibility aliases (don't overwrite background config)
  surface: colors.panelInset,
  border: colors.ink,
  bg: colors.bg,
  muted: colors.muted,
  accent: colors.rewardStar,
} as const;

export type Theme = typeof theme;
export type ButtonVariant = keyof typeof baseTheme.buttonVariants;

export function getButtonColors(variant: ButtonVariant) {
  return baseTheme.buttonVariants[variant];
}

export function scaleSize(n: number, width: number): number {
  const scale = Math.max(baseTheme.layout.minScale, Math.min(baseTheme.layout.maxScale, width / baseTheme.layout.baseWidth));
  return n * scale;
}

/**
 * Chunky button geometry, shared by every screen.
 *
 * A chunky button is two Views: a solid ink View drawn behind the face and
 * nudged 6px down, and the face on top with a 3px ink border. No boxShadow,
 * no elevation.
 */
export const chunkyButton = {
  borderWidth: baseTheme.borderWidth,
  shadowOffset: 6,
  defaultRadius: baseTheme.radius.bigButton,
} as const;

export interface ChunkyButtonStyles {
  /** Wrapper: relative, reserves the strip of ink exposed under the face. */
  wrap: ViewStyle;
  /** The solid ink View placed behind the face. */
  shadow: ViewStyle;
  /** The visible face: color fill plus the 3px ink outline. */
  face: ViewStyle;
}

export function chunkyButtonStyles(
  faceColor: string,
  radius: number = chunkyButton.defaultRadius
): ChunkyButtonStyles {
  return {
    wrap: { position: 'relative', paddingBottom: chunkyButton.shadowOffset },
    shadow: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: chunkyButton.shadowOffset,
      bottom: 0,
      borderRadius: radius,
      backgroundColor: colors.ink,
    },
    face: {
      borderWidth: chunkyButton.borderWidth,
      borderColor: colors.ink,
      borderRadius: radius,
      backgroundColor: faceColor,
    },
  };
}
