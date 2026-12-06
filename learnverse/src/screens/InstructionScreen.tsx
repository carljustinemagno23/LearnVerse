import React, { useEffect, useRef } from 'react';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { CartoonText } from '../components/CartoonText';
import { Lexi } from '../components/Lexi';
import { theme } from '../theme';
import { GRADE3_GAME_REGISTRY } from '../games/registry';
import { speakGameInstruction, stopNarrator } from '../services/speech';

interface InstructionScreenProps {
  navigation: any;
  route: any;
}

export const InstructionScreen: React.FC<InstructionScreenProps> = ({ navigation, route }) => {
  const gameId = route.params?.gameId;
  const game = GRADE3_GAME_REGISTRY.find((item) => item.id === gameId) ?? GRADE3_GAME_REGISTRY[0];
  const instructions = game.teacherInstructions ?? `${game.title} is ready to play.`;
  const hasSpoken = useRef(false);

  useEffect(() => {
    const speakOnce = () => {
      if (hasSpoken.current) return;
      hasSpoken.current = true;
      void speakGameInstruction(instructions);
    };
    const focus = navigation.addListener('focus', speakOnce);
    const blur = navigation.addListener('blur', () => { void stopNarrator(); });
    if (navigation.isFocused()) speakOnce();
    return () => {
      focus();
      blur();
      void stopNarrator();
    };
  }, [instructions, navigation]);

  return (
    <ScreenContainer scrollable contentStyle={styles.scrollContent}>
      <View style={styles.content}>
        <CartoonText size={28} color={theme.colors.rewardStar} mode="outline" style={styles.title}>
          {game.title}
        </CartoonText>
        <Lexi pose="thinking" size={96} />
        <View style={styles.card}>
          <CartoonText size={15} color={theme.colors.ink} mode="simple" style={styles.instructions}>
            {instructions}
          </CartoonText>
        </View>
        <GameButton
          label="Hear Instructions"
          variant="blue"
          height={54}
          textSize={18}
          onPress={() => void speakGameInstruction(instructions)}
          width="80%"
        />
        <GameButton
          label="Start game"
          variant="green"
          height={54}
          textSize={18}
          onPress={() => navigation.navigate('Game', {
            gameId: game.id,
            tier: route.params?.tier,
            level: route.params?.level,
          })}
          width="80%"
        />
        <GameButton
          label="Back to games"
          variant="yellow"
          height={52}
          textSize={18}
          onPress={() => navigation.goBack()}
          width="50%"
        />
      </View>
    </ScreenContainer>
  );
};

import { StyleSheet, View } from 'react-native';

const styles = StyleSheet.create({
  scrollContent: { paddingVertical: 16 },
  content: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', gap: 14, width: '100%' },
  title: { width: '100%', textAlign: 'center', paddingHorizontal: 8 },
  card: { width: '100%', backgroundColor: theme.colors.panelInset, borderWidth: 3, borderColor: theme.colors.panelRim, borderRadius: 22, padding: 18 },
  instructions: { textAlign: 'center', lineHeight: 22 },
});