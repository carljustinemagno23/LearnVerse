import React, { useCallback, useEffect, useRef } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { Panel } from '../components/Panel';
import { CartoonText } from '../components/CartoonText';
import { LexiBubble } from '../components/Lexi';
import { StarBackground } from '../components/StarBackground';
import { speakTeacher, stopNarrator } from '../services/speech';
import { theme } from '../theme';
import type { SharedValue } from 'react-native-reanimated';

type CelebrationParams = {
  gameTitle?: string;
  level?: number;
  pointsAwarded?: number;
  message?: string;
  gameId?: string;
  tier?: 'Beginner' | 'Intermediate' | 'Advanced';
  nextTier?: 'Beginner' | 'Intermediate' | 'Advanced';
  nextLevel?: number;
  trophyIds?: string[];
};

type CelebrationStack = {
  Celebration: CelebrationParams | undefined;
  LearningPath: { gameId: string } | undefined;
  GameSelect: undefined;
  Home: undefined;
  Game: { gameId: string; tier?: 'Beginner' | 'Intermediate' | 'Advanced'; level?: number } | undefined;
};

type CelebrationScreenProps = NativeStackScreenProps<CelebrationStack, 'Celebration'>;

const CELEBRATION_MESSAGES = [
  'You did it! Great job finishing this level.',
  'Way to go! You mastered another level.',
  'Awesome work! Keep learning with Lexi.',
  'Fantastic! You are doing so well.',
  'You rocked this level! Keep it up!',
];

const ConfettiPiece: React.FC<{ index: number; progress: SharedValue<number> }> = ({ index, progress }) => {
  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [-30, 180 + (index % 4) * 18]) },
      { translateX: interpolate(progress.value, [0, 1], [0, (index % 2 ? 1 : -1) * (38 + index * 6)]) },
      { rotate: `${interpolate(progress.value, [0, 1], [0, 90 + index * 14])}deg` },
    ],
  }));
  return <Animated.Text style={[styles.confetti, style]}>{index % 3 === 0 ? '⭐' : '✨'}</Animated.Text>;
};

export const CelebrationScreen: React.FC<CelebrationScreenProps> = ({ navigation, route }) => {
  const isFocused = useIsFocused();
  const { gameTitle, level, pointsAwarded, message: customMessage } = route.params ?? {};
  const messageIndex = useRef(0);
  const speakRequested = useRef(false);
  const handled = useRef(false);
  const celebrationProgress = useSharedValue(0);
  const trophyProgress = useSharedValue(0);
  const [displayedPoints, setDisplayedPoints] = React.useState(0);

  const celebrationMessage = customMessage ?? CELEBRATION_MESSAGES[messageIndex.current % CELEBRATION_MESSAGES.length];
  const trophyNames: Record<string, string> = {
    welcome: 'Welcome Aboard',
    words_100: 'Word Catcher',
    words_500: 'Word Collector',
    words_2000: 'Word Master',
    hard_perfect_5: 'Hard Worker',
    hard_perfect_25: 'Hard Hero',
    hard_perfect_100: 'Hard Legend',
    streak_3: 'Three in a Row',
    streak_7: 'Week of Stars',
    streak_30: 'Month of Stars',
    hint_free_10: 'All on My Own',
    boss_slayer: 'Boss Slayer',
    night_owl: 'Night Owl',
  };

  useEffect(() => {
    celebrationProgress.value = withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) });
  }, [celebrationProgress]);

  useEffect(() => {
    if (route.params?.trophyIds?.length) {
      trophyProgress.value = withSpring(1, { damping: 10, stiffness: 170 });
    }
  }, [route.params?.trophyIds, trophyProgress]);

  useEffect(() => {
    const total = route.params?.pointsAwarded ?? 0;
    if (total <= 0) return undefined;
    setDisplayedPoints(0);
    const step = Math.max(1, Math.ceil(total / 14));
    const timer = setInterval(() => {
      setDisplayedPoints((current) => {
        const next = Math.min(total, current + step);
        if (next === total) clearInterval(timer);
        return next;
      });
    }, 36);
    return () => clearInterval(timer);
  }, [route.params?.pointsAwarded]);

  const coinStyle = useAnimatedStyle(() => ({
    opacity: 1 - celebrationProgress.value,
    transform: [
      { translateX: interpolate(celebrationProgress.value, [0, 1], [-96, 0]) },
      { translateY: interpolate(celebrationProgress.value, [0, 1], [36, -88]) },
      { scale: interpolate(celebrationProgress.value, [0, 0.6, 1], [1, 1.25, 0.4]) },
    ],
  }));
  const trophyPopStyle = useAnimatedStyle(() => ({
    opacity: interpolate(trophyProgress.value, [0, 1], [0, 1]),
    transform: [{ scale: interpolate(trophyProgress.value, [0, 1], [0.72, 1]) }],
  }));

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
      navigation.popTo('LearningPath', { gameId: route.params.gameId });
    } else {
      navigation.navigate('Home');
    }
  }, [navigation, route.params?.gameId]);

  const quitToHome = useCallback(() => {
    if (handled.current) return;
    handled.current = true;
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  }, [navigation]);

  const startLevel = useCallback((replay: boolean) => {
    if (handled.current) return;
    const { gameId: currentGame, tier, level, nextTier, nextLevel } = route.params ?? {};
    if (!currentGame) {
      quitToHome();
      return;
    }
    handled.current = true;
    navigation.reset({
      index: 3,
      routes: [
        { name: 'Home' },
        { name: 'GameSelect' },
        { name: 'LearningPath', params: { gameId: currentGame } },
        {
          name: 'Game',
          params: {
            gameId: currentGame,
            tier: replay ? tier : nextTier ?? tier,
            level: replay ? level : nextLevel ?? level,
          },
        },
      ],
    });
  }, [navigation, quitToHome, route.params]);

  return (
    <ScreenContainer>
      <StarBackground intensity="game" />
      <View style={styles.content}>
        <View pointerEvents="none" style={styles.confettiLayer}>
          {Array.from({ length: 14 }, (_, index) => (
            <ConfettiPiece key={index} index={index} progress={celebrationProgress} />
          ))}
        </View>
        <LexiBubble
          pose="cheer"
          size={120}
          message={celebrationMessage}
          textSize={16}
          stacked
        />
        {route.params?.trophyIds?.length ? (
          <Animated.View style={[styles.trophyCardWrap, trophyPopStyle]}>
          <Panel style={styles.trophyCard}>
            <CartoonText size={17} color={theme.colors.ink} mode="outline">Trophy unlocked!</CartoonText>
            <CartoonText size={14} color={theme.colors.ink} mode="simple">
              {route.params.trophyIds.map((id) => trophyNames[id] ?? id).join(' · ')}
            </CartoonText>
          </Panel>
          </Animated.View>
        ) : null}
        {pointsAwarded && pointsAwarded > 0 ? (
          <Panel style={styles.pointsCard}>
            <Animated.Text style={[styles.coin, coinStyle]}>⭐</Animated.Text>
            <CartoonText size={20} color={theme.colors.ink} mode="simple">{`+${displayedPoints} points earned!`}</CartoonText>
          </Panel>
        ) : null}
        <GameButton
          label="Home"
          variant="yellow"
          width={220}
          height={56}
          textSize={20}
          onPress={quitToHome}
        />
        <GameButton
          label="Next Level"
          variant="green"
          width={220}
          height={52}
          textSize={18}
          onPress={() => startLevel(false)}
        />
        <GameButton
          label="Replay"
          variant="blue"
          width={220}
          height={52}
          textSize={18}
          onPress={() => startLevel(true)}
        />
        <GameButton label="Map" variant="red" width={220} height={48} textSize={17} onPress={returnToMap} />
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 12 },
  pointsCard: { padding: 12, width: '100%', alignItems: 'center' },
  trophyCard: { padding: 12, width: '100%', alignItems: 'center', gap: 4 },
  trophyCardWrap: { width: '100%' },
  confettiLayer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  confetti: { position: 'absolute', fontSize: 24 },
  coin: { position: 'absolute', zIndex: 2, fontSize: 28 },
});