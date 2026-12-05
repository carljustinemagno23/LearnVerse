import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { theme } from '../theme';

const COLORS = [theme.colors.settingsSecondary, theme.colors.yellow, theme.colors.mint, theme.colors.pink, theme.colors.lilac];
const LINE_ONE = 'Learn';
const LINE_TWO = 'Verse';

const Tile: React.FC<{ letter: string; color: string; size: number; index: number; animate: boolean }> = ({ letter, color, size, index, animate }) => {
  const opacity = useSharedValue(animate ? 0 : 1);
  useEffect(() => {
    if (!animate) return undefined;
    opacity.value = withDelay(index * 28, withTiming(1, { duration: 700 }));
    return () => cancelAnimation(opacity);
  }, [animate, index, opacity]);
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: 0.96 + opacity.value * 0.04 }],
  }));
  return (
    <Animated.View style={[styles.tile, { width: size, height: size, backgroundColor: color }, style]}>
      <Text style={[styles.letter, { fontSize: size * 0.62 }]} allowFontScaling={false}>{letter}</Text>
    </Animated.View>
  );
};

/** LearnVerse wordmark built from alphabet blocks. */
export const Wordmark: React.FC<{ size?: number; animate?: boolean }> = ({ size = 58, animate = true }) => (
  <View accessible accessibilityRole="header" accessibilityLabel="LearnVerse" style={styles.wrap}>
    <View style={styles.row}>
      {LINE_ONE.split('').map((letter, i) => (
        <Tile key={`a${i}`} letter={letter} color={COLORS[i % COLORS.length]} size={size} index={i} animate={animate} />
      ))}
    </View>
    <View style={[styles.row, { marginLeft: size * 0.5 }]}>
      {LINE_TWO.split('').map((letter, i) => (
        <Tile key={`b${i}`} letter={letter} color={COLORS[(i + 1) % COLORS.length]} size={size} index={i + 5} animate={animate} />
      ))}
    </View>
  </View>
);

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 10 },
  row: { flexDirection: 'row', gap: 6 },
  tile: {
    borderWidth: 4,
    borderBottomWidth: 10,
    borderColor: theme.colors.ink,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letter: { fontFamily: theme.fonts.bold, color: theme.colors.ink, includeFontPadding: false },
});
