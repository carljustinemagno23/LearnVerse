import React, { useCallback, useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Polygon, Rect } from 'react-native-svg';
import { getSettings } from '../db/repositories';
import { theme } from '../theme';

const MAX_STARS = 30;

/** Fixed star positions (deterministic, not random every render). */
const STAR_POSITIONS = [
  { x: 4, y: 8 }, { x: 12, y: 16 }, { x: 27, y: 8 }, { x: 43, y: 13 }, { x: 69, y: 7 },
  { x: 91, y: 13 }, { x: 97, y: 27 }, { x: 36, y: 27 }, { x: 17, y: 33 }, { x: 58, y: 24 },
  { x: 75, y: 38 }, { x: 6, y: 48 }, { x: 28, y: 43 }, { x: 48, y: 51 }, { x: 95, y: 48 },
  { x: 62, y: 57 }, { x: 12, y: 64 }, { x: 34, y: 68 }, { x: 54, y: 72 }, { x: 70, y: 67 },
  { x: 92, y: 63 }, { x: 16, y: 79 }, { x: 30, y: 91 }, { x: 50, y: 82 }, { x: 72, y: 90 },
  { x: 96, y: 82 }, { x: 8, y: 95 }, { x: 42, y: 37 }, { x: 84, y: 19 }, { x: 24, y: 58 },
] as const;

/** A few star shapes drawn with SVG. */
const STAR_SHAPES = [
  { type: 'circle', r: 6 },
  { type: 'circle', r: 9 },
  { type: 'diamond', size: 10 },
  { type: 'star', points: 5, outerRadius: 7, innerRadius: 3 },
  { type: 'cross', size: 8 },
] as const;

interface StarBackgroundProps {
  intensity?: 'full' | 'game';
  reduceMotion?: boolean;
}

const ReanimatedView = Animated.View;

/** Fixed 2-decimal number for SVG paths; avoids exponent notation and "-0.00". */
function fix(value: number): string {
  const fixed = value.toFixed(2);
  return fixed === '-0.00' ? '0.00' : fixed;
}

function starPoints(points: number, outerRadius: number, innerRadius: number): string {
  let d = '';
  const angleStep = Math.PI / points;
  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    const theta = i * angleStep - Math.PI / 2;
    // Raw Math.cos/sin values come out as 4.28e-16 style decimals, which
    // react-native-svg rejects ("Invalid number formatting character").
    const px = fix(Math.cos(theta) * radius);
    const py = fix(Math.sin(theta) * radius);
    d += `${i === 0 ? 'M' : 'L'}${px} ${py} `;
  }
  return `${d}Z`;
}

const StarShape: React.FC<{
  x: number;
  y: number;
  shape: (typeof STAR_SHAPES)[number];
  color: string;
  size: number;
  active: boolean;
  delay: number;
}> = ({ x, y, shape, color, size, active, delay }) => {
  const opacity = useSharedValue(0.1);
  const driftX = useSharedValue(0);
  const driftY = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(opacity);
    cancelAnimation(driftX);
    cancelAnimation(driftY);
    if (!active) return;
    opacity.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 1400 + delay % 900 }),
          withTiming(0.1, { duration: 1300 + delay % 1100 })
        ),
        -1,
        true
      )
    );
    driftX.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 3400 + delay % 1300 }),
          withTiming(0, { duration: 3400 + delay % 1300 })
        ),
        -1,
        true
      )
    );
    driftY.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 3000 + delay % 1500 }),
          withTiming(0, { duration: 3000 + delay % 1500 })
        ),
        -1,
        true
      )
    );
  }, [active, delay, opacity, driftX, driftY]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateX: interpolate(driftX.value, [0, 1], [-5, 5]) },
      { translateY: interpolate(driftY.value, [0, 1], [-5, 5]) },
    ],
  }));

  const cx = shape.type === 'circle' ? size / 2 : undefined;
  const cy = shape.type === 'circle' ? size / 2 : undefined;

  return (
    <ReanimatedView
      pointerEvents="none"
      style={[styles.starContainer, { left: `${x}%`, top: `${y}%`, width: size, height: size }, style]}
    >
      <Svg width={size} height={size}>
        {shape.type === 'circle' ? (
          <Circle cx={cx} cy={cy} r={shape.r} fill={color} />
        ) : shape.type === 'diamond' ? (
          <Rect x={size / 2 - shape.size / 2} y={size / 2 - shape.size / 2} width={shape.size} height={shape.size} fill={color} />
        ) : shape.type === 'star' ? (
          <Polygon points={starPoints(shape.points, shape.outerRadius, shape.innerRadius)} fill={color} />
        ) : (
          <>
            <Path d={`M${fix(size / 2)} 0 L${fix(size / 2)} ${fix(size)}`} stroke={color} strokeWidth={2} />
            <Path d={`M0 ${fix(size / 2)} L${fix(size)} ${fix(size / 2)}`} stroke={color} strokeWidth={2} />
          </>
        )}
      </Svg>
    </ReanimatedView>
  );
};

export const StarBackground: React.FC<StarBackgroundProps> = ({ intensity = 'full', reduceMotion }) => {
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [settingsReduceMotion, setSettingsReduceMotion] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const settings = await getSettings();
        if (!cancelled) setSettingsReduceMotion(Boolean(settings.reduce_motion));
      } catch {
        // settings not ready yet; defaults stay false
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      setActive(state === 'active');
    });
    return () => subscription.remove();
  }, []);

  const shouldAnimate = active && !reduceMotion && !settingsReduceMotion;

  const starCount = intensity === 'game' ? Math.min(12, MAX_STARS) : MAX_STARS;

  const starColors = [theme.colors.yellow, theme.colors.lexiOrange, theme.colors.cream];

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.container]}>
      <View pointerEvents="none" style={styles.base} />
      <View pointerEvents="box-none" style={styles.objects}>
        {STAR_POSITIONS.slice(0, starCount).map((pos, index) => {
          const shape = STAR_SHAPES[index % STAR_SHAPES.length];
          const color = starColors[index % starColors.length];
          const size = 10 + (index % 4) * 3;
          return (
            <StarShape
              key={`star-${index}`}
              x={pos.x}
              y={pos.y}
              shape={shape}
              color={color}
              size={size}
              active={shouldAnimate}
              delay={(index * 173) % 2200}
            />
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { backgroundColor: theme.colors.bgTop },
  base: { ...StyleSheet.absoluteFill, backgroundColor: theme.colors.bgTop },
  objects: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  starContainer: { position: 'absolute' },
});