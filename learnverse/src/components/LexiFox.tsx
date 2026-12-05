import React, { useEffect, useRef, useState } from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { theme } from '../theme';
import { subscribeNarrationState } from '../services/speech';
import { useReduceMotion } from '../hooks/useReduceMotion';

export type LexiEmotion = 'hello' | 'idle' | 'happy' | 'cheer' | 'proud' | 'curious' | 'thinking' | 'encouraging' | 'worried' | 'surprised' | 'oops' | 'wink';
interface LexiFoxProps { emotion: LexiEmotion; size: number; style?: StyleProp<ViewStyle>; accessibilityLabel?: string }

/** Parametric SVG character. Every emotion changes the eyes, brows, and mouth without replacing the mascot. */
export const LexiFox: React.FC<LexiFoxProps> = ({ emotion, size, style, accessibilityLabel = 'Lexi the fox' }) => {
  const [blink, setBlink] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const blinkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blinkCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reduceMotion = useReduceMotion();
  const jump = useSharedValue(0);
  useEffect(() => {
    let active = true;
    const scheduleBlink = () => {
      blinkTimer.current = setTimeout(() => {
        if (!active) return;
        setBlink(true);
        blinkCloseTimer.current = setTimeout(() => setBlink(false), 120);
        scheduleBlink();
      }, 3000 + Math.random() * 2000);
    };
    scheduleBlink();
    return () => {
      active = false;
      if (blinkTimer.current) clearTimeout(blinkTimer.current);
      if (blinkCloseTimer.current) clearTimeout(blinkCloseTimer.current);
    };
  }, []);
  useEffect(() => subscribeNarrationState(setSpeaking), []);
  useEffect(() => {
    if (!reduceMotion && (emotion === 'cheer' || emotion === 'proud')) {
      jump.value = withSequence(withTiming(-9, { duration: 130 }), withTiming(0, { duration: 180 }));
    } else jump.value = 0;
  }, [emotion, jump, reduceMotion]);
  const movement = useAnimatedStyle(() => ({ transform: [{ translateY: jump.value }, { rotate: emotion === 'thinking' ? '-4deg' : '0deg' }] }));
  const closed = blink || emotion === 'wink';
  const wide = emotion === 'surprised' || emotion === 'curious';
  const frown = emotion === 'worried' || emotion === 'oops';
  const open = emotion === 'cheer' || emotion === 'hello' || emotion === 'surprised';
  return (
    <Animated.View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel} style={[styles.root, { width: size, height: size }, movement, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 120 120">
        <Path d="M22 91Q17 104 8 106Q23 115 39 99M95 91Q103 105 113 103Q104 116 87 101" fill={theme.colors.lexiOrange} stroke={theme.colors.ink} strokeWidth={4} strokeLinejoin="round" />
        <Path d="M20 48L15 9L43 27Q60 19 77 27L105 9L100 51Q108 68 99 86Q88 105 60 107Q32 105 21 86Q12 68 20 48Z" fill={theme.colors.lexiOrange} stroke={theme.colors.ink} strokeWidth={5} strokeLinejoin="round" />
        <Path d="M24 22L39 32L27 47ZM96 22L81 32L93 47Z" fill={theme.colors.pink} stroke={theme.colors.ink} strokeWidth={3} strokeLinejoin="round" />
        {emotion === 'worried' || emotion === 'oops' ? <Path d="M35 48L51 53M69 53L85 48" stroke={theme.colors.ink} strokeWidth={4} strokeLinecap="round" /> : null}
        {emotion === 'proud' || emotion === 'happy' || emotion === 'cheer' ? <Path d="M36 53Q43 46 51 52M69 52Q77 46 84 53" fill="none" stroke={theme.colors.ink} strokeWidth={4} strokeLinecap="round" /> : null}
        {closed ? <Path d="M36 57Q43 63 50 57M70 57Q77 63 84 57" fill="none" stroke={theme.colors.ink} strokeWidth={4} strokeLinecap="round" /> : <>
          <Ellipse cx={43} cy={wide ? 58 : 57} rx={wide ? 7 : 5} ry={wide ? 9 : 7} fill={theme.colors.cream} stroke={theme.colors.ink} strokeWidth={2} />
          <Ellipse cx={77} cy={wide ? 58 : 57} rx={wide ? 7 : 5} ry={wide ? 9 : 7} fill={theme.colors.cream} stroke={theme.colors.ink} strokeWidth={2} />
          <Circle cx={44} cy={58} r={3} fill={theme.colors.ink} /><Circle cx={76} cy={58} r={3} fill={theme.colors.ink} />
        </>}
        <Ellipse cx={60} cy={72} rx={28} ry={23} fill={theme.colors.cream} stroke={theme.colors.ink} strokeWidth={3} />
        <Ellipse cx={60} cy={68} rx={5} ry={4} fill={theme.colors.ink} />
        {open || speaking ? <Path d="M51 80Q60 77 69 80Q69 94 60 94Q51 94 51 80Z" fill={theme.colors.pink} stroke={theme.colors.ink} strokeWidth={2.5} /> : frown ? <Path d="M50 87Q60 77 70 87" fill="none" stroke={theme.colors.ink} strokeWidth={3} strokeLinecap="round" /> : <Path d="M50 81Q60 92 70 81" fill="none" stroke={theme.colors.ink} strokeWidth={3} strokeLinecap="round" />}
        <Ellipse cx={34} cy={74} rx={6} ry={4} fill={theme.colors.pink} opacity={0.9} /><Ellipse cx={86} cy={74} rx={6} ry={4} fill={theme.colors.pink} opacity={0.9} />
        {emotion === 'oops' || emotion === 'worried' ? <G><Path d="M88 27Q96 36 89 43Q82 37 88 27Z" fill={theme.colors.sky} stroke={theme.colors.ink} strokeWidth={2} /></G> : null}
        {emotion === 'proud' || emotion === 'cheer' ? <Path d="M100 29L103 36L110 39L103 42L100 49L97 42L90 39L97 36Z" fill={theme.colors.yellow} stroke={theme.colors.ink} strokeWidth={1.5} /> : null}
      </Svg>
    </Animated.View>
  );
};

const styles = StyleSheet.create({ root: { alignItems: 'center', justifyContent: 'center' } });
