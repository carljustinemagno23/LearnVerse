import React, { ReactNode } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { theme } from '../theme';
import { CartoonText } from './CartoonText';

interface PanelProps {
  children: ReactNode;
  title?: string;
  style?: ViewStyle;
  titleStyle?: ViewStyle;
  insetStyle?: ViewStyle;
}

export const Panel: React.FC<PanelProps> = ({
  children,
  title,
  style,
  titleStyle,
  insetStyle,
}) => (
  <View style={[styles.panel, style]}>
    {title && (
      <View style={[styles.ribbon, titleStyle]}>
        <CartoonText size={18} color={theme.colors.ink} mode="simple">{title.toUpperCase()}</CartoonText>
      </View>
    )}
    <View style={[styles.rim, insetStyle]}>
      <View style={styles.inset}>{children}</View>
    </View>
  </View>
);

const styles = StyleSheet.create({
  panel: {
    backgroundColor: 'transparent',
    borderRadius: theme.radius.panel,
    overflow: 'hidden',
  },
  ribbon: {
    backgroundColor: theme.colors.rewardStar,
    borderBottomWidth: 3,
    borderBottomColor: theme.colors.rewardStarDark,
    borderTopLeftRadius: theme.radius.panel,
    borderTopRightRadius: theme.radius.panel,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    alignItems: 'center',
  },
  rim: {
    backgroundColor: theme.colors.panelRim,
    borderRadius: theme.radius.panel,
    padding: 3,
  },
  inset: {
    backgroundColor: theme.colors.panelInset,
    borderRadius: theme.radius.panel - 3,
    padding: theme.spacing.lg,
  },
});