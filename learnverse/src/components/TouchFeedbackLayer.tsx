import React, { createContext, ReactNode, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { GestureResponderEvent, Platform, StyleSheet, View, ViewProps } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { theme } from '../theme';

type GloveKind = 'point' | 'thumbs';
interface TouchMark { id: number; x: number; y: number; kind: GloveKind }
interface FeedbackApi { celebrate: (x?: number, y?: number) => void }

const FeedbackContext = createContext<FeedbackApi>({ celebrate: () => undefined });
export const useTouchFeedback = () => useContext(FeedbackContext);
const TouchCaptureView = View as React.ComponentType<ViewProps & {
  onTouchStartCapture?: (event: GestureResponderEvent) => void;
}>;

const GloveHand: React.FC<{ kind: GloveKind }> = ({ kind }) => (
  <Svg width={66} height={66} viewBox="0 0 100 100">
    {kind === 'point' ? (
      <>
        <Path d="M16 7C7 9 4 17 10 25L39 53L26 53C13 53 8 60 13 70C18 81 35 89 56 91L70 96C80 99 91 94 94 85L97 76C100 66 94 58 85 57L82 37C80 24 71 15 60 15C54 9 46 9 39 13C33 7 24 5 16 7Z" fill="#FFFFFF" stroke="#4059C7" strokeWidth="7" strokeLinejoin="round" />
        <Path d="M17 15C16 22 31 35 42 49C45 54 42 60 36 60L23 60C31 72 49 79 66 80C78 82 88 76 89 68C90 63 86 61 80 62L75 39C73 29 67 23 59 23C52 22 49 28 52 35C49 23 41 21 36 27C33 17 25 14 17 15Z" fill="#F4F4F4" opacity={0.85} />
      </>
    ) : (
      <>
        <Path d="M45 94C32 91 22 83 18 71L9 52C5 43 9 34 18 32C23 31 27 34 31 39L34 45L31 17C30 7 37 3 44 4C51 5 54 10 55 18L57 39C62 29 72 29 78 35C86 34 92 41 91 49C98 54 98 65 93 73L82 88C73 98 60 99 45 94Z" fill="#FFFFFF" stroke="#4059C7" strokeWidth="7" strokeLinejoin="round" />
        <Path d="M39 47L37 18C37 12 40 9 44 10C48 11 48 15 49 21L51 52L55 53C55 41 59 36 65 37C70 38 71 43 70 54L75 53C79 43 86 42 88 48C91 54 84 63 85 66C88 57 94 57 94 63C94 71 83 82 76 87C66 94 49 90 41 83C35 77 32 67 27 56C24 50 26 45 30 44C35 42 38 46 41 54Z" fill="#F4F4F4" opacity={0.9} />
      </>
    )}
  </Svg>
);

const TouchMarkView: React.FC<{ mark: TouchMark; reduceMotion: boolean }> = ({ mark, reduceMotion }) => {
  const progress = useSharedValue(0);
  React.useEffect(() => {
    progress.value = withSequence(
      withTiming(1, { duration: reduceMotion ? 1 : 120 }),
      withTiming(1, { duration: reduceMotion ? 200 : 130 }),
      withTiming(0, { duration: reduceMotion ? 100 : 250 }),
    );
  }, [progress, reduceMotion]);
  const animated = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: reduceMotion ? 1 : 0.72 + progress.value * 0.28 }],
  }));
  const xOffset = mark.kind === 'point' ? 12 : 33;
  const yOffset = mark.kind === 'point' ? 3 : 30;
  return (
    <Animated.View pointerEvents="none" style={[styles.mark, { left: mark.x - xOffset, top: mark.y - yOffset }, animated]}>
      <GloveHand kind={mark.kind} />
    </Animated.View>
  );
};

export const TouchFeedbackLayer: React.FC<{ children: ReactNode; reduceMotion: boolean }> = ({ children, reduceMotion }) => {
  const [marks, setMarks] = useState<TouchMark[]>([]);
  const nextId = useRef(1);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);

  const addMark = useCallback((x: number, y: number, kind: GloveKind) => {
    const id = nextId.current++;
    setMarks((current) => [...current.slice(-2), { id, x, y, kind }]);
    setTimeout(() => setMarks((current) => current.filter((mark) => mark.id !== id)), reduceMotion ? 320 : 510);
  }, [reduceMotion]);

  const celebrate = useCallback((x?: number, y?: number) => {
    const point = x !== undefined && y !== undefined ? { x, y } : lastPoint.current;
    if (point) addMark(point.x, point.y, 'thumbs');
  }, [addMark]);

  const api = useMemo(() => ({ celebrate }), [celebrate]);
  const captureTouch = useCallback((event: GestureResponderEvent) => {
    const { pageX, pageY } = event.nativeEvent;
    lastPoint.current = { x: pageX, y: pageY };
    addMark(pageX, pageY, 'point');
  }, [addMark]);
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
          {marks.map((mark) => <TouchMarkView key={mark.id} mark={mark} reduceMotion={reduceMotion} />)}
        </View>
      </TouchCaptureView>
    </FeedbackContext.Provider>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  mark: { position: 'absolute', zIndex: 10000, width: 66, height: 66, shadowColor: theme.colors.ink, shadowOpacity: 0.3, shadowRadius: 2, shadowOffset: { width: 1, height: 2 } },
});
