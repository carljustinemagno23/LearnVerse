import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { Wordmark } from './Wordmark';
import { theme } from '../theme';

type Phase = 'fueling' | 'liftoff' | 'title';

interface LaunchScreenProps {
  ready: boolean;
  reduceMotion: boolean;
  onFinish: () => void;
}

const ROCKET_PATH = 'M35 4C52 24 52 70 48 96H22C18 70 18 24 35 4Z';

const SmokePuff: React.FC<{ index: number; active: boolean }> = ({ index, active }) => {
  const progress = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(progress);
    if (active) {
      progress.value = withDelay(index * 75, withTiming(1, { duration: 850 }));
    } else {
      progress.value = 0;
    }
    return () => cancelAnimation(progress);
  }, [active, index, progress]);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.25, 1], [0, 0.62, 0]),
    transform: [
      { translateX: -progress.value * (18 + (index % 3) * 10) },
      { translateY: progress.value * (30 + (index % 4) * 8) },
      { scale: 0.25 + progress.value * 1.1 },
    ],
  }));
  const size = 16 + (index % 3) * 7;
  return <Animated.View pointerEvents="none" style={[styles.smoke, { width: size, height: size, borderRadius: size / 2, left: 35 + (index % 3) * 7, top: 112 + Math.floor(index / 3) * 3 }, style]} />;
};

const Spark: React.FC<{ index: number; active: boolean }> = ({ index, active }) => {
  const progress = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(progress);
    if (active) progress.value = withDelay(index * 95, withTiming(1, { duration: 520 }));
    else progress.value = 0;
    return () => cancelAnimation(progress);
  }, [active, index, progress]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [
      { translateX: (index % 2 ? 1 : -1) * progress.value * (24 + index * 5) },
      { translateY: progress.value * (25 + index * 6) },
      { scale: 1 - progress.value * 0.45 },
    ],
  }));
  return <Animated.View pointerEvents="none" style={[styles.spark, { left: 30 + index * 6, top: 111 + (index % 2) * 6 }, style]} />;
};

const Rocket: React.FC<{ flying: boolean }> = ({ flying }) => {
  const flicker = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(flicker);
    if (flying) flicker.value = withRepeat(withSequence(
      withTiming(1, { duration: 420 }),
      withTiming(0.25, { duration: 420 }),
    ), -1, false);
    else flicker.value = 0;
    return () => cancelAnimation(flicker);
  }, [flicker, flying]);
  const flameStyle = useAnimatedStyle(() => ({
    opacity: 0.75 + flicker.value * 0.25,
    transform: [{ scale: 0.8 + flicker.value * 0.3 }],
  }));
  return (
    <View style={styles.rocketWrap}>
      {flying ? Array.from({ length: 10 }, (_, index) => <SmokePuff key={`smoke-${index}`} index={index} active />) : null}
      {flying ? Array.from({ length: 5 }, (_, index) => <Spark key={`spark-${index}`} index={index} active />) : null}
      <Svg width={84} height={156} viewBox="0 0 70 130">
        <Path d={ROCKET_PATH} fill={theme.colors.pink} stroke={theme.colors.ink} strokeWidth={4} strokeLinejoin="round" />
        <Circle cx={35} cy={48} r={9} fill={theme.colors.yellow} stroke={theme.colors.ink} strokeWidth={4} />
        <Path d="M22 74L6 100L22 96ZM48 74L64 100L48 96Z" fill={theme.colors.mint} stroke={theme.colors.ink} strokeWidth={4} strokeLinejoin="round" />
        <Path d="M27 100L35 126L43 100Z" fill={theme.colors.yellow} stroke={theme.colors.ink} strokeWidth={4} strokeLinejoin="round" />
      </Svg>
      {flying ? (
        <Animated.View style={[styles.flame, flameStyle]}>
          <Svg width={42} height={44} viewBox="0 0 42 44">
            <Path d="M21 1C21 13 39 19 33 34C29 44 12 45 7 35C1 23 17 13 21 1Z" fill={theme.colors.coral} stroke={theme.colors.ink} strokeWidth={2.5} />
            <Path d="M21 15C22 23 29 26 26 34C24 40 15 39 13 34C10 28 20 22 21 15Z" fill={theme.colors.yellow} />
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
};

export const LaunchScreen: React.FC<LaunchScreenProps> = ({ ready, reduceMotion, onFinish }) => {
  const [phase, setPhase] = useState<Phase>('fueling');
  const onFinishRef = useRef(onFinish);
  const fuel = useSharedValue(0);
  const shake = useSharedValue(0);
  const fly = useSharedValue(0);
  const titleOpacity = useSharedValue(0);
  const taglineOpacity = useSharedValue(0);
  const onFinishTitle = () => onFinishRef.current();
  onFinishRef.current = onFinish;


  useEffect(() => {
    if (!ready) {
      fuel.value = withTiming(0.82, { duration: 2300 });
      if (!reduceMotion) shake.value = withRepeat(withSequence(withTiming(-1, { duration: 100 }), withTiming(1, { duration: 100 })), -1, true);
      else shake.value = 0;
      return () => { cancelAnimation(fuel); cancelAnimation(shake); };
    }

    cancelAnimation(shake);
    shake.value = 0;
    if (reduceMotion) {
      setPhase('title');
      titleOpacity.value = withTiming(1, { duration: 450 });
      taglineOpacity.value = withDelay(150, withTiming(1, { duration: 350 }));
      const timeout = setTimeout(onFinishTitle, 760);
      return () => clearTimeout(timeout);
    }

    fuel.value = withTiming(1, { duration: 350 }, (finished) => {
      if (finished) runOnJS(setPhase)('liftoff');
    });
    return undefined;
  }, [ready, reduceMotion, fuel, shake, titleOpacity, taglineOpacity]);

  useEffect(() => {
    if (phase !== 'liftoff') return undefined;
    fly.value = withDelay(100, withTiming(1, { duration: 950 }, (finished) => {
      if (finished) runOnJS(setPhase)('title');
    }));
    return () => cancelAnimation(fly);
  }, [phase, fly]);

  useEffect(() => {
    if (phase !== 'title' || reduceMotion) return undefined;
    titleOpacity.value = withTiming(1, { duration: 700 });
    taglineOpacity.value = withDelay(250, withTiming(1, { duration: 450 }));
    const timeout = setTimeout(onFinishTitle, 1450);
    return () => clearTimeout(timeout);
  }, [phase, reduceMotion, titleOpacity, taglineOpacity]);

  const rocketStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: shake.value * 2 + fly.value * 340 },
      { translateY: -fly.value * 600 },
      { rotate: `${fly.value * 45}deg` },
    ],
  }));
  const fuelStyle = useAnimatedStyle(() => ({ width: `${fuel.value * 100}%` }));
  const titleStyle = useAnimatedStyle(() => ({ opacity: titleOpacity.value, transform: [{ scale: 0.96 + titleOpacity.value * 0.04 }] }));
  const taglineStyle = useAnimatedStyle(() => ({ opacity: taglineOpacity.value }));
  const tile = 58;

  return (
    <View style={styles.root} accessibilityLabel="Loading LearnVerse">
      {phase !== 'title' ? (
        <View style={styles.center}>
          <Animated.View style={rocketStyle}><Rocket flying={phase === 'liftoff' && !reduceMotion} /></Animated.View>
          <View style={styles.fuelTrack}><Animated.View style={[styles.fuelFill, fuelStyle]} /></View>
          <Text style={styles.caption}>{phase === 'fueling' ? 'Fueling up...' : 'Blast off!'}</Text>
        </View>
      ) : (
        <Animated.View style={[styles.center, titleStyle]}>
          <Wordmark size={tile} animate={false} />
          <Animated.Text style={[styles.tagline, taglineStyle]}>English adventures for Grades 2 and 3</Animated.Text>
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.bgTop, alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', justifyContent: 'center', gap: 20, paddingHorizontal: 24 },
  rocketWrap: { width: 84, height: 168, alignItems: 'center', position: 'relative' },
  flame: { position: 'absolute', left: 21, top: 120 },
  smoke: { position: 'absolute', backgroundColor: '#D8D2D9', borderWidth: 2, borderColor: theme.colors.ink },
  spark: { position: 'absolute', width: 7, height: 7, borderRadius: 4, backgroundColor: theme.colors.yellow, borderWidth: 1, borderColor: theme.colors.ink },
  fuelTrack: { width: 260, height: 28, borderRadius: 15, borderWidth: 4, borderColor: theme.colors.ink, backgroundColor: theme.colors.panelInset, overflow: 'hidden', marginTop: 20 },
  fuelFill: { height: '100%', backgroundColor: theme.colors.settingsSecondary, borderRadius: 11 },
  caption: { fontFamily: theme.fonts.bold, fontSize: 20, color: theme.colors.yellow },
  tagline: { fontFamily: theme.fonts.bold, fontSize: 16, color: theme.colors.yellow, textAlign: 'center' },
});


