import React from 'react';
import { Pressable, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { playUiClick } from '../services/audio';
import { triggerLightImpact } from '../services/haptics';
import { theme } from '../theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type IconName = 'pause' | 'back' | 'settings' | 'sound' | 'hint' | 'shop' | 'home' | 'close' | 'star' | 'heart';

const iconMap: Record<IconName, string> = {
  pause: 'Ⅱ',
  back: '←',
  settings: '⚙',
  sound: '🔊',
  hint: '💡',
  shop: '🏪',
  home: '🏠',
  close: '✕',
  star: '★',
  heart: '♥',
};

interface IconTileProps {
  icon: IconName;
  onPress: () => void;
  size?: number;
  delay?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  disabled?: boolean;
  color?: string;
  glyph?: string;
  showBadge?: boolean;
  badgeCount?: number;
}

export const IconTile: React.FC<IconTileProps> = ({
  icon,
  onPress,
  size = 56,
  delay = 0,
  style,
  accessibilityLabel,
  disabled = false,
  color = theme.colors.panel,
  glyph,
  showBadge = false,
  badgeCount = 0,
}) => {
  const entrance = useSharedValue(50);
  const opacity = useSharedValue(0);
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateY: entrance.value + pressed.value * 2 },
      { scale: 1 - pressed.value * 0.05 },
    ],
  }));

  React.useEffect(() => {
    entrance.value = withDelay(delay, withSpring(0, { damping: 12, stiffness: 180 }));
    opacity.value = withDelay(delay, withTiming(1, { duration: 250 }));
    return () => {
      cancelAnimation(entrance);
      cancelAnimation(opacity);
      cancelAnimation(pressed);
    };
  }, [delay, entrance, opacity, pressed]);

  return (
    <AnimatedPressable
      onPressIn={() => {
        pressed.value = withSpring(1, { damping: 14, stiffness: 240 });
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
      style={[styles.tile, { width: size, height: size, backgroundColor: color }, animatedStyle, style]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? icon}
    >
      <CartoonText size={size * 0.45} color={theme.colors.text} mode="simple">{glyph ?? iconMap[icon]}</CartoonText>
      {showBadge && badgeCount > 0 && (
        <View style={styles.badge}>
          <CartoonText size={10} color={theme.colors.white} mode="simple">{badgeCount > 9 ? '9+' : badgeCount}</CartoonText>
        </View>
      )}
    </AnimatedPressable>
  );
};

import { View } from 'react-native';
import { CartoonText } from './CartoonText';

const styles = StyleSheet.create({
  tile: {
    borderWidth: 3,
    borderColor: theme.colors.ink,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: theme.colors.closeError,
    borderWidth: 1.5,
    borderColor: theme.colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
