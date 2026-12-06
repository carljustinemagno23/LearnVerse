import React, { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import { CartoonText } from './CartoonText';
import { theme } from '../theme';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring } from 'react-native-reanimated';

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
  <AnimatedPill points={points} style={style} onPress={onPress} showShopButton={showShopButton} shopLabel={shopLabel} />
);

const AnimatedPill: React.FC<CurrencyPillProps> = ({ points, style, onPress, showShopButton, shopLabel }) => {
  const scale = useSharedValue(1);
  const previousPoints = useRef(points);
  const [displayPoints, setDisplayPoints] = React.useState(points);
  const displayPointsRef = useRef(points);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  useEffect(() => {
    if (points === previousPoints.current) return;
    previousPoints.current = points;
    scale.value = withSequence(withSpring(1.16, { damping: 7 }), withSpring(1, { damping: 9 }));
    const difference = points - displayPointsRef.current;
    const step = Math.sign(difference) * Math.max(1, Math.ceil(Math.abs(difference) / 10));
    const timer = setInterval(() => {
      const current = displayPointsRef.current;
      const next = step > 0 ? Math.min(points, current + step) : Math.max(points, current + step);
      displayPointsRef.current = next;
      setDisplayPoints(next);
      if (next === points) clearInterval(timer);
    }, 36);
    return () => clearInterval(timer);
  }, [points, scale]);

  return (
  <Animated.View style={[styles.pill, style, animatedStyle]}>
    <View style={styles.coinArea}>
      <CartoonText size={22} color={theme.colors.rewardStar} mode="outline">★</CartoonText>
    </View>
    <CartoonText size={20} color={theme.colors.text} mode="simple" style={styles.points}>{displayPoints.toLocaleString()}</CartoonText>
    {showShopButton && onPress && (
      <Pressable style={styles.plusButton} onPress={onPress} accessibilityRole="button" accessibilityLabel={`Open ${shopLabel ?? 'Shop'}`}>
        <CartoonText size={16} color={theme.colors.text} mode="simple">+</CartoonText>
      </Pressable>
    )}
  </Animated.View>
  );
};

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