import React, { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { GestureResponderEvent, Platform, StyleSheet, View, ViewProps } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { theme } from '../theme';

/**
 * A single glove that follows the last tap. The box is 72px and the fingertip
 * sits at (34, 10) inside it, so `left = pageX - 34` and `top = pageY - 10`
 * put the fingertip exactly on the touch point.
 */
const GLOVE_SIZE = 72;
const FINGERTIP = { x: 34, y: 10 };
const RIPPLE_SIZE = 44;
const VISIBLE_MS = 600;

type GloveKind = 'point' | 'thumbs';

interface TouchMark { id: number; x: number; y: number; kind: GloveKind }
interface FeedbackApi { celebrate: (x?: number, y?: number) => void }

const FeedbackContext = createContext<FeedbackApi>({ celebrate: () => undefined });

/** Games call `celebrate()` when the learner answers correctly. */
export const useTouchFeedback = () => useContext(FeedbackContext);

const TouchCaptureView = View as React.ComponentType<ViewProps & {
  onTouchStartCapture?: (event: GestureResponderEvent) => void;
}>;

interface TouchPoint {
  pageX?: number;
  pageY?: number;
  clientX?: number;
  clientY?: number;
}

interface NativeTouchEventLike {
  touches?: ReadonlyArray<TouchPoint>;
  changedTouches?: ReadonlyArray<TouchPoint>;
  pageX?: number;
  pageY?: number;
  clientX?: number;
  clientY?: number;
}

/**
 * Reads the touch position from the shape React Native Web actually sends.
 * Web browsers can omit `nativeEvent.pageX/pageY`, so we also look inside
 * `touches`/`changedTouches` before falling back to client coordinates.
 */
function readTouchPoint(event: GestureResponderEvent): { x: number; y: number } | null {
  const native = event.nativeEvent as unknown as NativeTouchEventLike;
  const touch = native.touches?.[0] ?? native.changedTouches?.[0];
  const x = touch?.pageX ?? native.pageX ?? touch?.clientX ?? native.clientX;
  const y = touch?.pageY ?? native.pageY ?? touch?.clientY ?? native.clientY;
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) {
    return null;
  }
  return { x, y };
}

const PointingGlove: React.FC = () => (
  <Svg width={GLOVE_SIZE} height={GLOVE_SIZE} viewBox="0 0 72 72">
    <Path
      d="M34 10C29.6 10 27 13.6 27 18.2L27 38.6C22.6 39.9 19.2 43.9 19.2 48.8C19.2 50.8 19.7 52.6 20.6 54.2C16.9 56.6 15.5 61 17.9 65.1C20.4 69.4 26 71.4 31.8 71C39.8 71.6 48.8 69.6 54.8 64.2C59.8 59.7 61.4 53.1 59.4 47.2L57.3 40C55.7 33.4 49.6 28.8 42.6 28.8L41.2 28.8L41.2 18.2C41.2 13.6 38.4 10 34 10Z"
      fill="#FFFFFF"
      stroke="#4059C7"
      strokeWidth="5.5"
      strokeLinejoin="round"
    />
    <Path
      d="M34 15C31.6 15 30.6 16.8 30.6 19.4L30.6 42.6L36 43.4L36 19.4C36 16.8 35.6 15 34 15Z"
      fill="#EDEFF7"
    />
    <Path
      d="M24.8 47.6C24.8 51.6 28.8 54.6 33.8 54.6"
      fill="none"
      stroke="#4059C7"
      strokeWidth="3"
      strokeLinecap="round"
      opacity={0.45}
    />
    <Path
      d="M23.6 58.6C25.8 62.2 30.8 64 35.8 63.4"
      fill="none"
      stroke="#4059C7"
      strokeWidth="3"
      strokeLinecap="round"
      opacity={0.35}
    />
  </Svg>
);

const ThumbsUpGlove: React.FC = () => (
  <Svg width={GLOVE_SIZE} height={GLOVE_SIZE} viewBox="0 0 72 72">
    <Path
      d="M34 10C29.4 10 26.2 13.5 26.2 18.3L26.2 28.4L20.4 28.4C13.2 28.4 7.8 34 7.8 41.2L7.8 51.4C7.8 60.4 15.2 67 24.4 67L45 67C54.6 67 62 59.8 62 50.4L62 41.6C62 34.4 56.4 28.8 49.2 28.8L39.2 28.8L39.2 18.3C39.2 13.5 36.6 10 34 10Z"
      fill="#FFFFFF"
      stroke="#4059C7"
      strokeWidth="5.5"
      strokeLinejoin="round"
    />
    <Path
      d="M34 15C31.8 15 30.4 16.6 30.4 18.8L30.4 31.6L36 32.2L36 18.8C36 16.6 35.4 15 34 15Z"
      fill="#EDEFF7"
    />
    <Path d="M20.6 39.6C20.6 45 24.4 49.2 29.6 49.2" fill="none" stroke="#4059C7" strokeWidth="3" strokeLinecap="round" opacity={0.45} />
    <Path d="M20 48.8C20 54.2 23.8 58.4 29 58.4" fill="none" stroke="#4059C7" strokeWidth="3" strokeLinecap="round" opacity={0.35} />
  </Svg>
);

const TouchMarkView: React.FC<{ mark: TouchMark; reduceMotion: boolean }> = ({ mark, reduceMotion }) => {
  const pop = useSharedValue(0);
  const ripple = useSharedValue(0);

  useEffect(() => {
    pop.value = 0;
    ripple.value = 0;
    if (reduceMotion) {
      pop.value = withSequence(
        withTiming(1, { duration: 1 }),
        withDelay(VISIBLE_MS - 140, withTiming(0, { duration: 120 })),
      );
      return;
    }
    pop.value = withSequence(
      withTiming(1, { duration: 130, easing: Easing.out(Easing.back(2)) }),
      withDelay(VISIBLE_MS - 240, withTiming(0, { duration: 110 })),
    );
    ripple.value = withTiming(1, { duration: VISIBLE_MS, easing: Easing.out(Easing.quad) });
  }, [mark.id, pop, reduceMotion, ripple]);

  const gloveStyle = useAnimatedStyle(() => ({
    opacity: pop.value,
    transform: [{ scale: reduceMotion ? 1 : 0.6 + pop.value * 0.4 }],
  }));

  const rippleStyle = useAnimatedStyle(() => ({
    opacity: reduceMotion ? 0 : interpolate(ripple.value, [0, 0.12, 1], [0, 0.7, 0]),
    transform: [{ scale: interpolate(ripple.value, [0, 1], [0.45, 2.1]) }],
  }));

  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.ripple,
          { left: mark.x - RIPPLE_SIZE / 2, top: mark.y - RIPPLE_SIZE / 2 },
          rippleStyle,
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.glove,
          { left: mark.x - FINGERTIP.x, top: mark.y - FINGERTIP.y },
          gloveStyle,
        ]}
      >
        {mark.kind === 'thumbs' ? <ThumbsUpGlove /> : <PointingGlove />}
      </Animated.View>
    </>
  );
};

interface GloveOverlayProps {
  children: ReactNode;
  reduceMotion: boolean;
  /** Settings → Show glove. Defaults to on. */
  enabled?: boolean;
}

export const GloveOverlay: React.FC<GloveOverlayProps> = ({ children, reduceMotion, enabled = true }) => {
  const [mark, setMark] = useState<TouchMark | null>(null);
  const nextId = useRef(1);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const clearTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPending = useCallback(() => {
    if (clearTimer.current !== null) {
      clearTimeout(clearTimer.current);
      clearTimer.current = null;
    }
  }, []);

  const show = useCallback((x: number, y: number, kind: GloveKind) => {
    if (!enabled) return;
    lastPoint.current = { x, y };
    const id = nextId.current++;
    // One glove only: a new tap replaces (and restarts) the previous one.
    setMark({ id, x, y, kind });
    clearPending();
    clearTimer.current = setTimeout(() => {
      setMark((current) => (current?.id === id ? null : current));
    }, reduceMotion ? 320 : VISIBLE_MS);
  }, [clearPending, enabled, reduceMotion]);

  useEffect(() => () => clearPending(), [clearPending]);

  useEffect(() => {
    if (!enabled) {
      clearPending();
      setMark(null);
    }
  }, [clearPending, enabled]);

  const celebrate = useCallback((x?: number, y?: number) => {
    const point = x !== undefined && y !== undefined ? { x, y } : lastPoint.current;
    if (point) show(point.x, point.y, 'thumbs');
  }, [show]);

  const api = useMemo(() => ({ celebrate }), [celebrate]);

  const captureTouch = useCallback((event: GestureResponderEvent) => {
    const point = readTouchPoint(event);
    if (!point) return;
    show(point.x, point.y, 'point');
  }, [show]);

  return (
    <FeedbackContext.Provider value={api}>
      <TouchCaptureView
        style={styles.root}
        {...(Platform.OS === 'web'
          ? { onTouchStartCapture: captureTouch }
          : { onStartShouldSetResponderCapture: (event: GestureResponderEvent) => { captureTouch(event); return false; } })}
      >
        {children}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {mark ? <TouchMarkView key={mark.id} mark={mark} reduceMotion={reduceMotion} /> : null}
        </View>
      </TouchCaptureView>
    </FeedbackContext.Provider>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  glove: {
    position: 'absolute',
    zIndex: 10000,
    width: GLOVE_SIZE,
    height: GLOVE_SIZE,
    // Web paints shadow*-style props as a grey box around SVG children.
    ...(Platform.select({
      web: {},
      default: {
        shadowColor: theme.ink,
        shadowOpacity: 0.3,
        shadowRadius: 2,
        shadowOffset: { width: 1, height: 2 },
      },
    }) ?? {}),
  },
  ripple: {
    position: 'absolute',
    zIndex: 9999,
    width: RIPPLE_SIZE,
    height: RIPPLE_SIZE,
    borderRadius: RIPPLE_SIZE / 2,
    borderWidth: 4,
    borderColor: theme.rewardStar,
  },
});
