import React, { ReactNode, useEffect } from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { CartoonText } from './CartoonText';
import { playUiClick } from '../services/audio';
import { triggerLightImpact } from '../services/haptics';
import { theme, getButtonColors, ButtonVariant } from '../theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface GameButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  width?: number | `${number}%`;
  height?: number;
  delay?: number;
  textSize?: number;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  disabled?: boolean;
  uppercase?: boolean;
}

export const GameButton: React.FC<GameButtonProps> = ({
  label,
  onPress,
  variant = 'green',
  width = '100%',
  height = 56,
  delay = 0,
  textSize = 18,
  children,
  style,
  accessibilityLabel,
  disabled = false,
  uppercase = true,
}) => {
  const colors = getButtonColors(variant);
  const entrance = useSharedValue(160);
  const opacity = useSharedValue(0);
  const pressed = useSharedValue(0);

  useEffect(() => {
    entrance.value = withDelay(delay, withSpring(0, { damping: 10, stiffness: 90, mass: 0.8 }));
    opacity.value = withDelay(delay, withTiming(1, { duration: 300 }));
    return () => {
      cancelAnimation(entrance);
      cancelAnimation(opacity);
      cancelAnimation(pressed);
    };
  }, [delay, entrance, opacity, pressed]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateY: entrance.value + pressed.value * 7 },
      { scale: 1 - pressed.value * 0.02 },
    ],
  }));
  const shadowStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: 9 },
    ],
  }));

  const displayLabel = uppercase ? label.toUpperCase() : label;

  return (
    <Animated.View style={[styles.shadow, { width, height }, shadowStyle]}>
      <AnimatedPressable
        onPressIn={() => {
          pressed.value = withSpring(1, { damping: theme.animation.springDamping, stiffness: theme.animation.springStiffness });
        }}
        onPressOut={() => {
          pressed.value = withSpring(0, { damping: 12, stiffness: 220 });
        }}
        onPress={() => {
          if (disabled) return;
          triggerLightImpact();
          void playUiClick();
          onPress();
        }}
        disabled={disabled}
        style={[styles.button, { backgroundColor: colors.bg, height }, animatedStyle, style]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
      >
        <View pointerEvents="none" style={styles.shine} />
        {children ?? <CartoonText size={textSize} color={theme.colors.ink} mode="simple">{displayLabel}</CartoonText>}
      </AnimatedPressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  shadow: { backgroundColor: theme.colors.ink, borderRadius: theme.radius.button },
  button: { borderWidth: 5, borderColor: theme.colors.ink, borderRadius: theme.radius.button, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  shine: { position: 'absolute', top: 6, left: '14%', right: '14%', height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.45)' },
});