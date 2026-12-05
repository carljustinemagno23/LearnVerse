import React, { useCallback, useEffect, useRef } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { Panel } from '../components/Panel';
import { CartoonText } from '../components/CartoonText';
import { LexiBubble } from '../components/Lexi';
import { StarBackground } from '../components/StarBackground';
import { speakTeacher, stopNarrator } from '../services/speech';
import { theme } from '../theme';

type CelebrationParams = {
  gameTitle?: string;
  level?: number;
  pointsAwarded?: number;
  message?: string;
  gameId?: string;
};

type CelebrationStack = {
  Celebration: CelebrationParams | undefined;
  LearningPath: { gameId: string } | undefined;
  Home: undefined;
};

type CelebrationScreenProps = NativeStackScreenProps<CelebrationStack, 'Celebration'>;

const CELEBRATION_MESSAGES = [
  'You did it! Great job finishing this level.',
  'Way to go! You mastered another level.',
  'Awesome work! Keep learning with Lexi.',
  'Fantastic! You are doing so well.',
  'You rocked this level! Keep it up!',
];

export const CelebrationScreen: React.FC<CelebrationScreenProps> = ({ navigation, route }) => {
  const isFocused = useIsFocused();
  const { gameTitle, level, pointsAwarded, message: customMessage } = route.params ?? {};
  const messageIndex = useRef(0);
  const speakRequested = useRef(false);
  const handled = useRef(false);

  const celebrationMessage = customMessage ?? CELEBRATION_MESSAGES[messageIndex.current % CELEBRATION_MESSAGES.length];

  useEffect(() => {
    if (!isFocused) {
      void stopNarrator();
      return undefined;
    }
    const speak = async () => {
      if (speakRequested.current) return;
      speakRequested.current = true;
      const fullMessage = gameTitle && level
        ? `You completed ${gameTitle} Level ${level}! ${celebrationMessage}`
        : celebrationMessage;
      await speakTeacher(fullMessage, { pitch: 1.15, rate: 0.94 });
    };
    void speak();
    return () => {
      void stopNarrator();
    };
  }, [isFocused, gameTitle, level, celebrationMessage]);

  const nextMessage = useCallback(async () => {
    if (speakRequested.current) return;
    speakRequested.current = true;
    messageIndex.current += 1;
    const next = CELEBRATION_MESSAGES[messageIndex.current % CELEBRATION_MESSAGES.length];
    await speakTeacher(next, { pitch: 1.15, rate: 0.94 });
    speakRequested.current = false;
  }, []);

  const returnToMap = useCallback(() => {
    if (handled.current) return;
    handled.current = true;
    if (route.params?.gameId) {
      navigation.navigate('LearningPath', { gameId: route.params.gameId });
    } else {
      navigation.navigate('Home');
    }
  }, [navigation, route.params?.gameId]);

  const quitToHome = useCallback(() => {
    if (handled.current) return;
    handled.current = true;
    navigation.navigate('Home');
  }, [navigation]);

  return (
    <ScreenContainer>
      <StarBackground intensity="game" />
      <View style={styles.content}>
        <LexiBubble
          pose="cheer"
          size={120}
          message={celebrationMessage}
          textSize={16}
          stacked
        />
        {pointsAwarded && pointsAwarded > 0 ? (
          <Panel style={styles.pointsCard}>
            <CartoonText size={20} color={theme.colors.ink} mode="simple">
              {`+${pointsAwarded} points earned!`}
            </CartoonText>
          </Panel>
        ) : null}
        <GameButton
          label="Continue"
          variant="yellow"
          width={220}
          height={56}
          textSize={20}
          onPress={returnToMap}
        />
        <GameButton
          label="Quit"
          variant="red"
          width={220}
          height={48}
          textSize={18}
          onPress={quitToHome}
        />
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 16 },
  pointsCard: { padding: 12, width: '100%' },
});