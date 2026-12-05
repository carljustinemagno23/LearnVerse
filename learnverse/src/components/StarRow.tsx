import React from 'react';
import { Pressable, StyleSheet, View, ViewStyle } from 'react-native';
import { CartoonText } from './CartoonText';
import { theme } from '../theme';

interface StarRowProps {
  filled?: number;
  total?: number;
  size?: number;
  style?: ViewStyle;
  onPressStar?: (index: number) => void;
}

export const StarRow: React.FC<StarRowProps> = ({
  filled = 0,
  total = 5,
  size = 28,
  style,
  onPressStar,
}) => (
  <View style={[styles.row, style]}>
    {Array.from({ length: total }, (_, index) => {
      const isFilled = index < filled;
      return (
        <Pressable
          key={index}
          onPress={() => onPressStar?.(index)}
          style={styles.starWrapper}
          disabled={!onPressStar}
          accessibilityRole="button"
          accessibilityLabel={`Star ${index + 1}${isFilled ? ', filled' : ', empty'}`}
          accessibilityState={{ selected: isFilled }}
        >
          <CartoonText
            size={size}
            color={isFilled ? theme.colors.rewardStar : theme.colors.locked}
            mode={isFilled ? 'outline' : 'simple'}
          >
            ★
          </CartoonText>
        </Pressable>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  starWrapper: {
    padding: 2,
  },
});