import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { theme } from '../theme';

export type SpaceIntensity = 'full' | 'light' | 'game';

interface SpaceBackgroundProps {
  intensity: SpaceIntensity;
  reduceMotion?: boolean;
}

const TILE = 420;
const STAR_PATH = 'M20 1 L25 14 L39 15 L28 24 L31 38 L20 30 L9 38 L12 24 L1 15 L15 14 Z';
const STAR_POSITIONS = [
  [18, 26, 28], [118, 76, 18], [220, 34, 34], [350, 70, 22],
  [70, 152, 20], [176, 132, 26], [292, 164, 16], [382, 202, 30],
  [26, 272, 18], [132, 228, 32], [244, 300, 22], [336, 260, 28],
  [88, 368, 24], [208, 390, 16], [302, 370, 32],
] as const;
const DOT_POSITIONS = [[62, 96], [194, 80], [320, 122], [44, 212], [162, 194], [276, 228], [102, 320], [224, 352], [374, 318]] as const;

const Star: React.FC<{ x: number; y: number; size: number }> = ({ x, y, size }) => (
  <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y, width: size + 5, height: size + 5 }}>
    <Svg width="100%" height="100%" viewBox="0 0 44 44">
      <Path d={STAR_PATH} transform="translate(3 4)" fill={theme.colors.coral} />
      <Path d={STAR_PATH} fill={theme.colors.yellow} stroke={theme.colors.ink} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  </View>
);

const Dot: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y, width: 13, height: 15 }}>
    <Svg width="100%" height="100%" viewBox="0 0 16 18">
      <Circle cx={9} cy={10} r={6} fill={theme.colors.coral} />
      <Circle cx={7} cy={7} r={6} fill={theme.colors.yellow} stroke={theme.colors.ink} strokeWidth={1.5} />
    </Svg>
  </View>
);

export const SpaceBackground: React.FC<SpaceBackgroundProps> = ({ intensity, reduceMotion: reduceMotionProp }) => {
  const { width, height } = useWindowDimensions();
  const systemOrSettingReduced = useReduceMotion();
  const reduceMotion = reduceMotionProp ?? systemOrSettingReduced;
  const [active, setActive] = useState(AppState.currentState === 'active');
  const drift = useSharedValue(0);
  const driftStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: drift.value }, { translateY: -drift.value }],
  }));

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    cancelAnimation(drift);
    if (active && !reduceMotion) {
      drift.value = withRepeat(withTiming(TILE, { duration: 52000, easing: Easing.linear }), -1, false);
    } else {
      drift.value = 0;
    }
    return () => cancelAnimation(drift);
  }, [active, drift, reduceMotion]);

  const opacity = intensity === 'game' ? 0.38 : intensity === 'light' ? 0.7 : 1;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.root]}>
      <Animated.View
        style={[styles.pattern, { width: width + TILE * 2, height: height + TILE * 2, left: -TILE, top: -TILE, opacity }, driftStyle]}
      >
        {Array.from({ length: 3 }, (_, row) => Array.from({ length: 3 }, (_, column) => (
          <View key={`${row}-${column}`} pointerEvents="none" style={{ position: 'absolute', left: column * TILE, top: row * TILE, width: TILE, height: TILE }}>
            {STAR_POSITIONS.map(([x, y, size], index) => <Star key={`s-${row}-${column}-${index}`} x={x} y={y} size={size} />)}
            {DOT_POSITIONS.map(([x, y], index) => <Dot key={`d-${row}-${column}-${index}`} x={x} y={y} />)}
          </View>
        ))) }
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { backgroundColor: theme.colors.bgTop, overflow: 'hidden' },
  pattern: { position: 'absolute' },
});
