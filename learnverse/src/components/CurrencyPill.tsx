import React from 'react';
import { Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import { CartoonText } from './CartoonText';
import { theme } from '../theme';
import { IconTile, IconName } from './IconTile';

interface CurrencyPillProps {
  points: number;
  style?: ViewStyle;
  onPress?: () => void;
  showShopButton?: boolean;
  shopLabel?: string;
}

export const CurrencyPill: React.FC<CurrencyPillProps> = ({
  points,
  style,
  onPress,
  showShopButton = false,
  shopLabel = 'Shop',
}) => (
  <View style={[styles.pill, style]}>
    <View style={styles.coinArea}>
      <CartoonText size={22} color={theme.colors.rewardStar} mode="outline">★</CartoonText>
    </View>
    <CartoonText size={20} color={theme.colors.text} mode="simple" style={styles.points}>{points.toLocaleString()}</CartoonText>
    {showShopButton && onPress && (
      <Pressable style={styles.plusButton} onPress={onPress} accessibilityRole="button" accessibilityLabel="Open Shop">
        <CartoonText size={16} color={theme.colors.text} mode="simple">+</CartoonText>
      </Pressable>
    )}
  </View>
);

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.panelInset,
    borderWidth: 3,
    borderColor: theme.colors.panelRim,
    borderRadius: theme.radius.pill,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    gap: theme.spacing.xs,
    minHeight: 48,
  },
  coinArea: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.colors.panel,
    borderWidth: 2,
    borderColor: theme.colors.panelRim,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: -4,
  },
  points: {
    fontWeight: '700',
    flexShrink: 1,
  },
  plusButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.colors.goConfirm,
    borderWidth: 2,
    borderColor: theme.colors.goConfirmDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
});