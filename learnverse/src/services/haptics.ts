import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

export function triggerLightImpact(): void {
  if (Platform.OS === 'web') return;

  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch((error: unknown) => {
    console.warn('Haptic feedback failed:', error);
  });
}
