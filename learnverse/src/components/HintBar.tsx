import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import HintIcon from '../hints/HintIcon';
import { CartoonText } from './CartoonText';
import { HINT_META, HintId, HintSet } from '../hints/hintConfig';
import { theme } from '../theme';

interface HintBarProps {
  /** One weak, one medium and one strong hint for this game. */
  hints: HintSet;
  /** How many of each hint the learner owns. */
  owned: Partial<Record<HintId, number>>;
  /** Free hints from the daily chest, spent before the owned stock. */
  freeHints?: number;
  /** Hints already spent on this round. */
  used?: readonly HintId[];
  /** Blocks taps while the round is resolving or the game is paused. */
  disabled?: boolean;
  onUse: (id: HintId) => void;
  /** Called instead of `onUse` when the learner has none of that hint. */
  onNeedHints: () => void;
}

/**
 * One horizontal row of hint icons with an owned-count badge. No words, so the
 * row stays short and never covers the play area. A hint with a zero badge is
 * greyed out and opens the shop, because hints are only bought outside games.
 */
export const HintBar: React.FC<HintBarProps> = ({
  hints,
  owned,
  freeHints = 0,
  used = [],
  disabled = false,
  onUse,
  onNeedHints,
}) => (
  <View style={styles.row}>
    {hints.map((id) => {
      const count = owned[id] ?? 0;
      // A free chest hint can be spent on any hint, so a zero-count hint still
      // reads as one shot while one is available.
      const available = count > 0 ? count : freeHints > 0 ? 1 : 0;
      const spent = used.includes(id);
      const meta = HINT_META[id];
      const label = count > 0
        ? `${meta.label}, ${count} owned`
        : freeHints > 0
          ? `${meta.label}, use your free hint`
          : `${meta.label}, none owned, open the shop`;

      return (
        <Pressable
          key={id}
          onPress={() => (count > 0 || freeHints > 0 ? onUse(id) : onNeedHints())}
          disabled={disabled || spent}
          style={[styles.button, (spent || available === 0) && styles.unavailable]}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ disabled: disabled || spent }}
        >
          <HintIcon id={id} size={40} />
          <View style={[styles.badge, available === 0 && styles.badgeEmpty]}>
            <CartoonText size={11} color={theme.colors.cream} mode="simple">{`${available}`}</CartoonText>
          </View>
        </Pressable>
      );
    })}
  </View>
);

const styles = StyleSheet.create({
  row: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: theme.spacing.sm,
  },
  button: {
    flex: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unavailable: {
    opacity: 0.4,
  },
  badge: {
    position: 'absolute',
    right: '22%',
    top: 0,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: theme.colors.coral,
    borderWidth: 1.5,
    borderColor: theme.colors.panelInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeEmpty: {
    backgroundColor: theme.colors.muted,
  },
});
