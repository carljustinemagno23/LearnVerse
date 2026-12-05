import React, { createContext, ReactNode, useContext } from 'react';
import { Platform, StyleProp, StyleSheet, Text, TextStyle, useWindowDimensions, View } from 'react-native';
import {
  FREDOKA_BOLD_FONT_FAMILY,
  FREDOKA_MEDIUM_FONT_FAMILY,
  FREDOKA_REGULAR_FONT_FAMILY,
  cartoonTextStyles,
} from '../theme';
import { theme, scaleSize } from '../theme';

const CartoonFontReadyContext = createContext(false);

export const CartoonFontProvider: React.FC<{ ready: boolean; children: ReactNode }> = ({ ready, children }) => (
  <CartoonFontReadyContext.Provider value={ready}>{children}</CartoonFontReadyContext.Provider>
);

interface CartoonTextProps {
  size: number;
  color: string;
  mode?: 'outline' | 'simple';
  children: string | number;
  numberOfLines?: number;
  style?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

const OUTLINE_DIRECTIONS = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
] as const;

export const CartoonText: React.FC<CartoonTextProps> = ({
  size,
  color,
  mode = 'simple',
  children,
  numberOfLines,
  style,
  accessibilityLabel,
}) => {
  const fontReady = useContext(CartoonFontReadyContext);
  const { width } = useWindowDimensions();
  const scaledSize = scaleSize(size, width);
  const fontStyle = fontReady
    ? Platform.OS === 'web'
      ? {
          fontFamily: mode === 'outline' ? FREDOKA_BOLD_FONT_FAMILY : FREDOKA_MEDIUM_FONT_FAMILY,
          fontWeight: mode === 'outline' ? '700' as const : '500' as const,
        }
      : { fontFamily: FREDOKA_BOLD_FONT_FAMILY }
    : cartoonTextStyles.simple;
  const baseStyle = [
    styles.text,
    { fontSize: scaledSize, lineHeight: scaledSize * 1.18, color },
    fontStyle,
    style,
  ];

  if (mode === 'simple') {
    return (
      <View accessible={Boolean(accessibilityLabel)} accessibilityLabel={accessibilityLabel}>
        <Text
          accessible={false}
          numberOfLines={numberOfLines}
          style={[baseStyle, styles.shadowText, { transform: [{ translateX: scaledSize * 0.04 }, { translateY: scaledSize * 0.04 }] }]}
        >
          {children}
        </Text>
        <Text numberOfLines={numberOfLines} style={[baseStyle, styles.fillText]} accessible={!accessibilityLabel}>{children}</Text>
      </View>
    );
  }

  const strokeWidth = Math.max(1.5, scaledSize * 0.06);
  return (
    <View accessible={Boolean(accessibilityLabel)} accessibilityLabel={accessibilityLabel}>
      <Text
        accessible={false}
        numberOfLines={numberOfLines}
        style={[baseStyle, styles.shadowText, { textShadowOffset: { width: scaledSize * 0.05, height: scaledSize * 0.05 } }]}
      >
        {children}
      </Text>
      {OUTLINE_DIRECTIONS.map(([x, y], index) => (
        <Text
          key={index}
          accessible={false}
          numberOfLines={numberOfLines}
          style={[
            baseStyle,
            styles.outlineText,
            { transform: [{ translateX: x * strokeWidth }, { translateY: y * strokeWidth }] },
          ]}
        >
          {children}
        </Text>
      ))}
      <Text numberOfLines={numberOfLines} style={[baseStyle, styles.fillText]} accessible={!accessibilityLabel}>{children}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  text: { includeFontPadding: false, textAlign: 'center', fontWeight: '700' },
  shadowText: { ...StyleSheet.absoluteFillObject, color: theme.colors.textOutline, textShadowColor: theme.colors.textOutline, textShadowRadius: 0 },
  outlineText: { ...StyleSheet.absoluteFillObject, color: theme.colors.textOutline },
  fillText: { position: 'relative' },
});