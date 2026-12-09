import React from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { CartoonText } from './CartoonText';
import { GameButton } from './GameButton';
import { theme } from '../theme';

interface GamePauseOverlayProps {
  visible: boolean;
  soundOn: boolean;
  onResume: () => void;
  onToggleSound: () => void;
  onQuit: () => void;
}

/**
 * One pause card for every game. Three big buttons keep the choice obvious:
 * keep playing, change the sound, or leave the game and return to the path.
 */
export const GamePauseOverlay: React.FC<GamePauseOverlayProps> = ({
  visible,
  soundOn,
  onResume,
  onToggleSound,
  onQuit,
}) => (
  <Modal visible={visible} transparent animationType="fade" onRequestClose={onResume}>
    <View style={styles.backdrop}>
      <View style={styles.card}>
        <CartoonText size={26} color={theme.colors.ink} mode="outline">Paused</CartoonText>
        <CartoonText size={13} color={theme.colors.ink} mode="simple" style={styles.note}>
          Take a breath. Your game is waiting.
        </CartoonText>
        <GameButton label="Resume" variant="green" height={58} textSize={20} onPress={onResume} />
        <GameButton
          label={`Sound ${soundOn ? 'On' : 'Off'}`}
          variant="blue"
          height={58}
          textSize={18}
          onPress={onToggleSound}
        />
        <GameButton label="Quit to path" variant="red" height={58} textSize={18} onPress={onQuit} />
      </View>
    </View>
  </Modal>
);

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(27,27,47,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    gap: 14,
    backgroundColor: theme.colors.panel,
    borderRadius: 24,
    borderWidth: 3,
    borderBottomWidth: 6,
    borderColor: theme.colors.ink,
    padding: 22,
  },
  note: { textAlign: 'center', lineHeight: 18, marginBottom: 2 },
});
