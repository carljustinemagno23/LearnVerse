import React from 'react';
import { Platform, StyleSheet, Text, TextProps } from 'react-native';
import { theme } from '../theme';

const fontForWeight: Record<string, string> = {
  '400': theme.fonts.regular,
  normal: theme.fonts.regular,
  '500': theme.fonts.medium,
  '600': theme.fonts.semiBold,
  '700': theme.fonts.bold,
  '800': theme.fonts.bold,
  '900': theme.fonts.bold,
  bold: theme.fonts.bold,
};

export const BrandText: React.FC<TextProps> = ({ style, ...props }) => {
  const flattenedStyle = StyleSheet.flatten(style);
  const fontFamily = Platform.OS === 'web'
    ? 'Arial, sans-serif'
    : fontForWeight[String(flattenedStyle?.fontWeight ?? '400')] ?? theme.fonts.regular;
  return <Text {...props} style={[style, { fontFamily }]} />;
};
