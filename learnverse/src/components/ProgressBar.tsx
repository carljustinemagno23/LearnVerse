import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, withDelay } from 'react-native-reanimated';
import { CartoonText } from './CartoonText';
import { theme } from '../theme';

interface ProgressBarProps {
  progress: number;
  max?: number;
  style?: ViewStyle;
  showPercent?: boolean;
  striped?: boolean;
  animate?: boolean;
  delay?: number;
  height?: number;
  fillColor?: string;
  trackColor?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  progress,
  max = 10,
  style,
  showPercent = false,
  striped = false,
  animate = true,
  delay = 0,
  height = 16,
  fillColor = theme.colors.rewardStar,
  trackColor = theme.colors.panelInset,
}) => {
  const clampedProgress = Math.max(0, Math.min(1, progress / max));
  const animatedProgress = useSharedValue(0);

  React.useEffect(() => {
    if (animate) {
      animatedProgress.value = withDelay(delay, withTiming(clampedProgress, { duration: 600 }));
    } else {
      animatedProgress.value = clampedProgress;
    }
  }, [clampedProgress, animate, delay, animatedProgress]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${animatedProgress.value * 100}%`,
  }));

  const percent = Math.round(clampedProgress * 100);
  const percentText = `${percent}%`;

  return (
    <View style={[styles.container, { height }, style]}>
      <View style={[styles.track, { backgroundColor: trackColor }]}>
        <Animated.View style={[styles.fill, { backgroundColor: fillColor, height: '100%' }, fillStyle]} />
        {striped && <View style={styles.stripes} />}
      </View>
      {showPercent && <CartoonText size={11} color={theme.colors.text} mode="simple" style={styles.percent}>{percentText}</CartoonText>}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    width: '100%',
  },
  track: {
    flex: 1,
    height: '100%',
    backgroundColor: theme.colors.panelInset,
    borderWidth: 2,
    borderColor: theme.colors.panelRim,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  fill: {
    height: '100%',
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingRight: 6,
  },
  stripes: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  percent: {
    minWidth: 40,
    textAlign: 'right',
  },
});