import React from 'react';
import { ImageStyle, StyleProp, StyleSheet, View, ViewStyle, useWindowDimensions } from 'react-native';
import { CartoonText } from './CartoonText';
import { LexiEmotion, LexiFox } from './LexiFox';
import { theme } from '../theme';

export type LexiPose = 'hello' | 'idle' | 'cheer' | 'thinking' | 'worried';

interface LexiProps {
  pose?: LexiPose;
  size?: number;
  style?: StyleProp<ImageStyle>;
  emotion?: LexiEmotion | 'excited';
  accessibilityLabel?: string;
}

/** Lexi, the LearnVerse learning buddy. */
export const Lexi: React.FC<LexiProps> = ({
  pose = 'idle',
  size = 110,
  style,
  emotion,
  accessibilityLabel = 'Lexi the fox',
}) => {
  const mood: LexiEmotion = emotion === 'excited' ? 'cheer' : emotion ?? (pose === 'worried' ? 'worried' : pose === 'thinking' ? 'thinking' : pose === 'cheer' ? 'cheer' : pose === 'hello' ? 'hello' : 'idle');
  return <LexiFox emotion={mood} size={size} style={style} accessibilityLabel={accessibilityLabel} />;
};

interface LexiBubbleProps {
  message?: string;
  pose?: LexiPose;
  size?: number;
  /** Puts Lexi under the bubble instead of beside it. */
  stacked?: boolean;
  style?: StyleProp<ViewStyle>;
  textSize?: number;
}

/** Lexi with a friendly speech bubble. */
export const LexiBubble: React.FC<LexiBubbleProps> = ({
  message,
  pose = 'idle',
  size = 92,
  stacked = false,
  style,
  textSize = 14,
}) => {
  const { width } = useWindowDimensions();
  const fittedTextSize = message ? Math.max(10, textSize - Math.max(0, message.length - 70) / 55) : textSize;
  return (
    <View
      style={[stacked ? styles.stacked : styles.row, style]}
      pointerEvents="none"
      accessible={Boolean(message)}
      accessibilityLabel={message}
    >
      {stacked ? null : <Lexi pose={pose} size={size} />}
      {message ? (
        <View style={[styles.bubble, { maxWidth: Math.min(300, width * 0.7) }, stacked && styles.bubbleStacked]}>
          <View style={[styles.bubbleTail, stacked ? styles.stackedTail : styles.rowTail]} />
          <CartoonText size={fittedTextSize} color={theme.ink} mode="simple" numberOfLines={3}>{message}</CartoonText>
        </View>
      ) : null}
      {stacked ? <Lexi pose={pose} size={size} style={styles.stackedMascot} /> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stacked: { alignItems: 'center', gap: 4 },
  bubble: {
    flexShrink: 1,
    backgroundColor: theme.cream,
    borderWidth: 3,
    borderColor: theme.ink,
    borderRadius: 18,
    paddingHorizontal: 12,
    paddingVertical: 9,
    position: 'relative',
  },
  bubbleStacked: { alignSelf: 'center' },
  bubbleTail: { position: 'absolute', width: 12, height: 12, backgroundColor: theme.cream, borderLeftWidth: 3, borderBottomWidth: 3, borderColor: theme.ink, transform: [{ rotate: '45deg' }] },
  rowTail: { left: -7, top: '50%' },
  stackedTail: { bottom: -7, left: '50%', transform: [{ rotate: '-45deg' }] },
  stackedMascot: { marginTop: 4 },
});
