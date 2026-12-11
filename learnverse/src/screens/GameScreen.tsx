import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { CurrencyPill } from '../components/CurrencyPill';
import { CartoonText } from '../components/CartoonText';
import { LexiBubble } from '../components/Lexi';
import { GamePauseOverlay } from '../components/GamePauseOverlay';
import { HintBar } from '../components/HintBar';
import { HintId, HintSet } from '../hints/hintConfig';
import { useTouchFeedback } from '../components/GloveOverlay';
import { theme } from '../theme';
import { createDeckPicker } from '../games/deckPicker';
import { getPlayer, getOwnedHints, getWalletPoints, useHint as spendHint } from '../db/repositories';
import { getUnseenQuestions, markQuestionSeen, Question } from '../db/repositories/contentRepository';
import {
  getConsecutiveCorrectAnswers,
  markLevelCompleted,
  recordAttempt,
  saveProgress,
  startLevelAttempt,
  ensureTierUnlocked,
  loadProgress,
  startLevelAt,
} from '../db/repositories/progressRepository';
import { addWalletPoints } from '../db/repositories/walletRepository';
import { applyAnswer, isLevelPassed } from '../progression/dda';
import { advanceAfterMastery } from '../progression/dda';
import { pointsAwardForAnswer } from '../progression/points';
import { Stage, Tier } from '../progression/types';
import { speakTeacher, stopNarrator } from '../services/speech';
import { getSettings, saveSettings } from '../db/repositories/settingsRepository';
import { checkHundredStarTrophy, getDailyChestStatus, unlockTrophies, TrophyId } from '../db/repositories/trophyRepository';
import type { GameParamList } from './gameParamList';

type GameScreenProps = NativeStackScreenProps<GameParamList, 'Game'>;

type PayloadPart = { stem: string; choices: string[]; answer: string };
type Payload = {
  type: 'mcq' | 'order' | 'spell' | 'combo';
  stem: string;
  choices?: string[];
  tokens?: string[];
  answer: string;
  parts?: PayloadPart[];
  tts_prompt?: string;
  hints?: Record<string, Record<string, unknown>>;
};

export const GameScreen: React.FC<GameScreenProps> = ({ navigation, route }) => {
  const gameId = route.params?.gameId ?? 'pick_it';
  const { celebrate } = useTouchFeedback();
  const [grade, setGrade] = useState<2 | 3>(3);
  const [tier, setTier] = useState<Tier>('Beginner');
  const [level, setLevel] = useState(1);
  const [stage, setStage] = useState<Stage>('Easy');
  const [bar, setBar] = useState(0);
  const [wallet, setWallet] = useState(0);
  const [pointsEarned, setPointsEarned] = useState(0);
  const [bossHp, setBossHp] = useState(100);
  const [soundOn, setSoundOn] = useState(true);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [question, setQuestion] = useState<Question | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [comboAnswers, setComboAnswers] = useState<string[]>([]);
  const [feedback, setFeedback] = useState('Choose the best answer!');
  const [missingContent, setMissingContent] = useState(false);
  const [ownedHints, setOwnedHints] = useState<Partial<Record<HintId, number>>>({});
  const [freeHints, setFreeHints] = useState(0);
  const [removedChoices, setRemovedChoices] = useState<string[]>([]);
  const [paused, setPaused] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [seconds, setSeconds] = useState(30);
  const [busy, setBusy] = useState(false);
  const handled = useRef(false);
  const answerLock = useRef<string | null>(null);
  const usedHints = useRef<Set<HintId>>(new Set());
  const usedAnyHint = useRef(false);
  const hadWrongAnswer = useRef(false);
  const roundAttempts = useRef(0);
  const roundCorrect = useRef(0);
  const deck = useMemo(() => createDeckPicker(), []);
  const insets = useSafeAreaInsets();
  /** True when the round was paused only to visit the hint shop. */
  const shopReturn = useRef(false);
  const coinProgress = useSharedValue(1);
  const answerEffect = useSharedValue(0);
  const wrongShake = useSharedValue(0);
  const correctGlow = useSharedValue(0);
  const answerEffectStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: wrongShake.value },
      { scale: interpolate(answerEffect.value, [0, 1], [1, 1.06]) },
    ],
  }));
  const correctGlowStyle = useAnimatedStyle(() => ({ opacity: correctGlow.value }));
  const coinFlightStyle = useAnimatedStyle(() => ({
    opacity: interpolate(coinProgress.value, [0, 0.2, 0.85, 1], [0, 1, 1, 0]),
    transform: [
      { translateX: interpolate(coinProgress.value, [0, 1], [-12, 118]) },
      { translateY: interpolate(coinProgress.value, [0, 1], [8, -260]) },
      { scale: interpolate(coinProgress.value, [0, 0.6, 1], [0.7, 1.15, 0.35]) },
    ],
  }));

  useEffect(() => {
    let active = true;
    void (async () => {
      const [player, progress, points, settings] = await Promise.all([
        getPlayer(),
        route.params?.tier && route.params.level
          ? startLevelAt(gameId, route.params.tier, route.params.level)
          : startLevelAttempt(gameId),
        getWalletPoints(),
        getSettings(),
      ]);
      if (!active) return;
      const learnerGrade = player?.grade_level === 2 ? 2 : 3;
      setGrade(learnerGrade);
      setTier(progress.tier);
      setLevel(progress.level);
      setStage(progress.stage);
      setBar(progress.barSegments);
      setWallet(points);
      setSoundOn(settings.voice_enabled === 1);
      setBossHp(100);
      usedAnyHint.current = false;
      hadWrongAnswer.current = false;
      roundAttempts.current = 0;
      roundCorrect.current = 0;
      const rows = await getUnseenQuestions(gameId, learnerGrade, progress.tier, progress.level, progress.stage);
      if (!active) return;
      setMissingContent(rows.length === 0);
      setQuestions(rows);
    })().catch((error) => {
      console.error('Unable to start game:', error);
      setMissingContent(true);
      setFeedback('This level could not be loaded.');
    });
    return () => { active = false; };
  }, [gameId]);

  useEffect(() => {
    if (questions.length === 0) return;
    const key = `${grade}/${tier}/${level}/${stage}`;
    const index = deck(key, questions.length);
    const row = questions[index];
    setQuestion(row);
    if (row) void markQuestionSeen(row.id);
    answerLock.current = null;
    usedHints.current.clear();
    setSelected([]);
    setComboAnswers([]);
    setRemovedChoices([]);
    setSeconds(stage === 'Hard' ? 20 : stage === 'Normal' ? 25 : 30);
  }, [deck, grade, level, questions, stage, tier]);

  useEffect(() => () => {
    void stopNarrator();
  }, []);

  useEffect(() => {
    if (!question || busy || handled.current || paused || pauseOpen) return;
    const timer = setInterval(() => {
      setSeconds((current) => {
        if (current <= 1) {
          clearInterval(timer);
          void submitAnswer(true);
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [question, busy, paused, pauseOpen]);

  const payload = question?.payload as Payload | undefined;
  const bossNames = ['Typo Monster', 'Grammar Goblin', 'Silent-E Ghost'];
  const bossName = bossNames[(level - 1) % bossNames.length];

  // Choices and letter tiles are shuffled for each question, so the answer is
  // not always in the same slot. `selected` keeps the original indexes.
  const choiceOrder = useMemo(() => {
    const choices = payload?.type === 'mcq' ? payload.choices ?? [] : [];
    const order = choices.map((_, index) => index);
    for (let index = order.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [order[index], order[swap]] = [order[swap], order[index]];
    }
    return order;
  }, [payload]);

  const tokenOrder = useMemo(() => {
    const tokens = payload?.type === 'spell' || payload?.type === 'order' ? payload.tokens ?? [] : [];
    const order = tokens.map((_, index) => index);
    for (let index = order.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [order[index], order[swap]] = [order[swap], order[index]];
    }
    return order;
  }, [payload]);

  const submitAnswer = async (timedOut = false) => {
    if (!question || !payload || busy || handled.current || answerLock.current === question.id) return;
    answerLock.current = question.id;
    setBusy(true);
    let correct = false;

    if (timedOut) {
      correct = false;
    } else if (payload.type === 'mcq') {
      const choiceIndex = selected[0];
      correct = choiceIndex !== undefined && payload.choices?.[choiceIndex] === payload.answer;
    } else if (payload.type === 'order' || payload.type === 'spell') {
      const tokens = selected.map((index) => payload.tokens?.[index] ?? '');
      correct = tokens.join(payload.type === 'spell' ? '' : ' ') === payload.answer;
    } else if (payload.type === 'combo') {
      correct = payload.parts?.every((part, index) => part.answer === comboAnswers[index]) ?? false;
    }

    try {
      const progress = await loadProgress(gameId);
      const outcome = applyAnswer(progress, correct);
      await recordAttempt(gameId, tier, level, stage, question.id, correct);
      if (correct) {
        answerEffect.value = withSequence(withTiming(1, { duration: 90 }), withSpring(0, { damping: 7 }));
        correctGlow.value = withSequence(withTiming(0.45, { duration: 100 }), withTiming(0, { duration: 600 }));
      } else {
        wrongShake.value = withSequence(
          withTiming(-7, { duration: 45 }),
          withTiming(7, { duration: 55 }),
          withTiming(-7, { duration: 55 }),
          withTiming(0, { duration: 45 })
        );
      }
      roundAttempts.current += 1;
      if (correct) roundCorrect.current += 1;
      else hadWrongAnswer.current = true;

      let award = 0;
      if (correct) {
        coinProgress.value = 0;
        coinProgress.value = withTiming(1, { duration: 720 });
        const streakBefore = await getConsecutiveCorrectAnswers();
        award = pointsAwardForAnswer(true, streakBefore - 1);
        await addWalletPoints(award, 'game_reward');
        setWallet((current) => current + award);
        setPointsEarned((current) => current + award);
        setFeedback('Great answer!');
        void speakTeacher('Great answer!');
        celebrate();
      } else {
        setFeedback(timedOut ? 'Time is up. Try the next clue.' : 'Not quite. You can keep going.');
        void speakTeacher(timedOut ? 'Time is up.' : 'Try the next clue.');
      }

      await saveProgress(gameId, outcome.state);
      setBar(outcome.state.barSegments);
      setStage(outcome.state.stage);

      const nextBossHp = gameId === 'boss_battle'
        ? correct ? Math.max(0, bossHp - 25) : Math.min(100, bossHp + 10)
        : bossHp;
      if (gameId === 'boss_battle') setBossHp(nextBossHp);

      if (isLevelPassed(outcome.state.barSegments) && (gameId !== 'boss_battle' || nextBossHp === 0)) {
        handled.current = true;
        const accuracy = roundAttempts.current > 0 ? roundCorrect.current / roundAttempts.current : 0;
        await markLevelCompleted(gameId, tier, level, accuracy);
        const advance = advanceAfterMastery(outcome.state);
        if (advance.unlockedTier) {
          await ensureTierUnlocked(gameId, advance.unlockedTier);
        }
        await saveProgress(gameId, advance.state);
        const trophyCandidates: TrophyId[] = ['first_win'];
        if (outcome.state.barSegments === 12 && !hadWrongAnswer.current) trophyCandidates.push('perfect_round');
        if (!usedAnyHint.current) trophyCandidates.push('no_hint_hero');
        if (level === 10) {
          trophyCandidates.push(
            tier === 'Beginner' ? 'beginner_cleared'
              : tier === 'Intermediate' ? 'intermediate_cleared'
                : 'advanced_cleared'
          );
        }
        const newlyUnlocked = await unlockTrophies(trophyCandidates);
        const bossBonus = gameId === 'boss_battle' ? 25 : 0;
        if (bossBonus > 0) {
          await addWalletPoints(bossBonus, 'boss_reward');
          setWallet((current) => current + bossBonus);
          setPointsEarned((current) => current + bossBonus);
        }
        if (await checkHundredStarTrophy()) newlyUnlocked.push('hundred_stars');
        navigation.navigate('Celebration', {
          gameTitle: gameId,
          level,
          pointsAwarded: pointsEarned + award + bossBonus,
          gameId,
          tier,
          nextTier: advance.state.tier,
          nextLevel: advance.state.level,
          trophyIds: newlyUnlocked,
        });
        return;
      }

      const nextRows = await getUnseenQuestions(gameId, grade, tier, level, outcome.state.stage);
      setQuestions(nextRows);
    } catch (error) {
      console.error('Unable to save answer:', error);
      answerLock.current = null;
      setFeedback('The answer could not be saved. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  /** Weak / medium / strong hints, chosen for the shape of this question. */
  const hints: HintSet = useMemo(
    () => (payload?.type === 'spell' || payload?.type === 'order'
      ? ['hear_it', 'extra_letter', 'reveal_half']
      : ['hear_it', 'remove_wrong', 'reveal_one']),
    [payload?.type]
  );

  const hintPayload = payload?.hints?.[hints[0]];

  const refreshHints = useCallback(async () => {
    try {
      const [owned, chest] = await Promise.all([getOwnedHints(), getDailyChestStatus()]);
      setOwnedHints(owned);
      setFreeHints(chest.freeHints);
    } catch (error) {
      console.error('Unable to read the hint inventory:', error);
    }
  }, []);

  /** Crosses out one wrong choice of the question the learner is working on. */
  const crossOutOne = (): boolean => {
    if (!payload) return false;
    if (payload.type === 'mcq' && payload.choices) {
      const choice = payload.choices.find(
        (item) => item !== payload.answer && !removedChoices.includes(item)
      );
      if (!choice) return false;
      setRemovedChoices((current) => [...current, choice]);
      return true;
    }
    if (payload.type === 'combo' && payload.parts) {
      const partIndex = payload.parts.findIndex((part, index) => !comboAnswers[index]);
      const part = payload.parts[partIndex];
      const choice = part?.choices.find(
        (item) => item !== part.answer && !removedChoices.includes(`${partIndex}:${item}`)
      );
      if (!choice) return false;
      setRemovedChoices((current) => [...current, `${partIndex}:${choice}`]);
      return true;
    }
    return false;
  };

  /** Fills the next correct letter or word into the answer row. */
  const revealNextToken = (): boolean => {
    if (!payload?.tokens) return false;
    const answerTokens = payload.type === 'spell' ? payload.answer.split('') : payload.answer.split(' ');
    const next = answerTokens[selected.length];
    const index = payload.tokens.findIndex(
      (token, tokenIndex) => token === next && !selected.includes(tokenIndex)
    );
    if (index < 0) return false;
    setSelected((current) => [...current, index]);
    return true;
  };

  const applyHint = async (id: HintId) => {
    if (!question || !payload || usedHints.current.has(id)) return;
    try {
      const result = await spendHint(id);
      if (result === 'none') {
        setFeedback('No hints left. Buy more in the Hint Shop.');
        await refreshHints();
        return;
      }
      usedHints.current.add(id);
      usedAnyHint.current = true;

      if (id === 'hear_it') {
        const spoken = typeof hintPayload?.tts === 'string'
          ? hintPayload.tts
          : payload.tts_prompt ?? payload.stem;
        setFeedback('Lexi is reading it aloud.');
        void speakTeacher(spoken, { pitch: 1.2, rate: 0.85 });
      } else if (id === 'remove_wrong') {
        setFeedback(crossOutOne()
          ? 'One wrong choice is gone.'
          : 'There is nothing to cross out here. Try another hint.');
      } else if (id === 'reveal_one') {
        let removed = 0;
        while (crossOutOne()) removed += 1;
        setFeedback(removed > 0
          ? 'Only the correct choice is left.'
          : 'There is nothing to cross out here. Try another hint.');
      } else if (id === 'extra_letter') {
        setFeedback(revealNextToken()
          ? 'One correct part is in place.'
          : 'Everything is already in place. Tap Check.');
      } else {
        let filled = 0;
        const half = Math.ceil((payload.answer.split(payload.type === 'spell' ? '' : ' ').length) / 2);
        while (filled < half && revealNextToken()) filled += 1;
        setFeedback(filled > 0
          ? 'Half of the answer is in place.'
          : 'Everything is already in place. Tap Check.');
      }
      await refreshHints();
    } catch (error) {
      console.error('Unable to use hint:', error);
      setFeedback('The hint could not be used. Please try again.');
    }
  };

  /** Hints come from the shop, so an empty badge sends the learner there. */
  const openHintShop = () => {
    setPaused(true);
    shopReturn.current = true;
    navigation.navigate('HintShop');
  };

  useFocusEffect(
    useCallback(() => {
      void refreshHints();
      if (shopReturn.current) {
        shopReturn.current = false;
        setPaused(false);
      }
    }, [refreshHints])
  );

  const toggleSound = async () => {
    try {
      const next = soundOn ? 0 : 1;
      await saveSettings({ voice_enabled: next });
      setSoundOn(next === 1);
      setFeedback(next ? 'Sound is on.' : 'Sound is off.');
    } catch (error) {
      console.error('Unable to change sound:', error);
    }
  };

  const toggleToken = (index: number) => {
    setSelected((current) => current.includes(index)
      ? current.filter((item) => item !== index)
      : [...current, index]);
  };

  /** Leave the game cleanly: stop the clock/voice and return to the level path. */
  const quitGame = useCallback(() => {
    setPauseOpen(false);
    setPaused(false);
    setBusy(false);
    handled.current = false;
    answerLock.current = null;
    void stopNarrator();
    navigation.popTo('LearningPath', { gameId });
  }, [gameId, navigation]);

  if (missingContent) {
    return (
      <ScreenContainer>
        <View style={styles.centered}>
          <LexiBubble pose="worried" size={96} message="This level has no questions yet." textSize={14} />
          <GameButton
            label="Back to path"
            variant="yellow"
            height={52}
            width="70%"
            onPress={() => navigation.popTo('LearningPath', { gameId })}
          />
        </View>
      </ScreenContainer>
    );
  }

  if (!payload) {
    return (
      <ScreenContainer>
        <Animated.Text style={[styles.answerCoin, coinFlightStyle]}>⭐</Animated.Text>
        <View style={styles.centered}>
          <LexiBubble pose="thinking" size={96} message="Loading your questions..." textSize={14} />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Pressable onPress={quitGame} style={styles.exit} accessibilityRole="button" accessibilityLabel="Quit level">
          <CartoonText size={16} color={theme.colors.ink} mode="simple">QUIT</CartoonText>
        </Pressable>
        <CartoonText size={15} color={theme.colors.text} mode="outline" style={styles.levelLabel}>{`${tier} · L${level}`}</CartoonText>
        <Pressable onPress={() => { setPaused(true); setPauseOpen(true); }} style={styles.pauseButton} accessibilityRole="button" accessibilityLabel="Pause game">
          <CartoonText size={15} color={theme.colors.ink} mode="simple">PAUSE</CartoonText>
        </Pressable>
      </View>
      <View style={styles.counterRow}><CurrencyPill points={wallet} /></View>
      <View style={styles.hud}>
        <View style={styles.timer}><CartoonText size={16} color={theme.colors.ink} mode="simple">{`${seconds}s`}</CartoonText></View>
        <View style={styles.bar}>
          {Array.from({ length: 12 }, (_, index) => (
            <View key={index} style={[styles.segment, index < bar && styles.segmentActive, index === 8 && styles.passSegment]} />
          ))}
        </View>
      </View>
      {gameId === 'boss_battle' ? (
        <View style={styles.bossBar}>
          <CartoonText size={23} color={theme.colors.coral} mode="outline">{`👾 ${bossName}`}</CartoonText>
          <CartoonText size={13} color={theme.colors.ink} mode="simple">{`BOSS HP ${bossHp}%`}</CartoonText>
          <View style={styles.bossTrack}><View style={[styles.bossFill, { width: `${bossHp}%` }]} /></View>
        </View>
      ) : null}
      <View style={styles.playArea}>
      <Animated.View style={[styles.scroll, answerEffectStyle]}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <CartoonText size={20} color={theme.colors.ink} mode="simple" style={styles.stem}>{payload.stem}</CartoonText>
        </View>

        {payload.type === 'mcq' && choiceOrder.map((choiceIndex) => !removedChoices.includes(payload.choices?.[choiceIndex] ?? '') ? (
          <GameButton key={`${choiceIndex}`} label={payload.choices?.[choiceIndex] ?? ''} width="100%" height={56} variant={selected[0] === choiceIndex ? 'yellow' : 'green'} uppercase={false}
            onPress={() => setSelected([choiceIndex])} />
        ) : null)}

        {(payload.type === 'order' || payload.type === 'spell') && (
          <>
            <View style={styles.answerRow}>
              {selected.map((index) => (
                <Pressable key={`selected-${index}`} onPress={() => toggleToken(index)} style={styles.answerTile}>
                  <CartoonText size={16} color={theme.colors.ink} mode="simple">{payload.tokens?.[index] ?? ''}</CartoonText>
                </Pressable>
              ))}
            </View>
            <View style={styles.tokenGrid}>
              {tokenOrder.map((index) => {
                const token = payload.tokens?.[index] ?? '';
                return (
                  <Pressable key={`${token}-${index}`} onPress={() => toggleToken(index)} style={[styles.answerTile, selected.includes(index) && styles.selectedTile]}>
                    <CartoonText size={16} color={theme.colors.ink} mode="simple">{token}</CartoonText>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}

        {payload.type === 'combo' && payload.parts?.map((part, partIndex) => (
          <View key={part.stem} style={styles.card}>
            <CartoonText size={16} color={theme.colors.ink} mode="simple">{part.stem}</CartoonText>
            {part.choices.filter((choice) => !removedChoices.includes(`${partIndex}:${choice}`)).map((choice) => (
              <GameButton key={choice} label={choice} width="100%" height={52} uppercase={false}
                variant={comboAnswers[partIndex] === choice ? 'yellow' : 'green'}
                onPress={() => setComboAnswers((current) => {
                  const next = [...current];
                  next[partIndex] = choice;
                  return next;
                })} />
            ))}
          </View>
        ))}
      </ScrollView>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.correctGlowOverlay, correctGlowStyle]} />
      </View>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        <View style={styles.feedbackRow}><LexiBubble pose={feedback.includes('Great') ? 'cheer' : feedback.includes('not') || feedback.includes('Time') ? 'worried' : 'thinking'} size={48} message={feedback} textSize={11} /></View>
        <HintBar
          hints={hints}
          owned={ownedHints}
          freeHints={freeHints}
          used={[...usedHints.current]}
          disabled={busy || paused}
          onUse={(id) => void applyHint(id)}
          onNeedHints={openHintShop}
        />
        <View style={styles.actionButton}>
          <GameButton label="Check" width="100%" height={52} variant="yellow" onPress={() => void submitAnswer()} disabled={busy} />
        </View>
      </View>

      <GamePauseOverlay
        visible={pauseOpen}
        soundOn={soundOn}
        onResume={() => { setPauseOpen(false); setPaused(false); }}
        onToggleSound={() => void toggleSound()}
        onQuit={quitGame}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { minHeight: 56, width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  exit: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 2, borderColor: theme.colors.ink, backgroundColor: theme.colors.coral },
  levelLabel: { flex: 1, minWidth: 0, textAlign: 'center' },
  pauseButton: { minWidth: 64, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 2, borderColor: theme.colors.ink, backgroundColor: theme.colors.yellow },
  counterRow: { width: '100%', alignItems: 'flex-end', minHeight: 42, justifyContent: 'center' },
  hud: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  timer: { width: 48, height: 48, borderRadius: 24, backgroundColor: theme.colors.cream, borderWidth: 3, borderColor: theme.colors.ink, alignItems: 'center', justifyContent: 'center' },
  bar: { flex: 1, height: 22, flexDirection: 'row', gap: 2, padding: 3, borderWidth: 2, borderColor: theme.colors.ink, borderRadius: 12, backgroundColor: theme.colors.panelInset },
  segment: { flex: 1, borderRadius: 5, backgroundColor: theme.colors.locked },
  segmentActive: { backgroundColor: theme.colors.yellow },
  passSegment: { borderLeftWidth: 3, borderLeftColor: theme.colors.ink },
  scroll: { flex: 1, width: '100%' },
  playArea: { flex: 1, width: '100%', overflow: 'hidden', borderRadius: 16 },
  correctGlowOverlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(92,232,137,0.28)', borderWidth: 3, borderColor: '#5CE889', borderRadius: 16 },
  scrollContent: { gap: 10, paddingBottom: 12 },
  card: { width: '100%', backgroundColor: theme.colors.panelInset, borderWidth: 3, borderColor: theme.colors.panelRim, borderRadius: 18, padding: 14, gap: 10 },
  stem: { textAlign: 'center' },
  review: { textAlign: 'center', backgroundColor: theme.colors.coral, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'center' },
  answerRow: { minHeight: 52, width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 6, backgroundColor: theme.colors.cream, borderRadius: 14, borderWidth: 2, borderColor: theme.colors.ink, padding: 6 },
  tokenGrid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  answerTile: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 3, borderColor: theme.colors.ink, backgroundColor: theme.colors.sky, paddingHorizontal: 10 },
  selectedTile: { backgroundColor: theme.colors.yellow },
  footer: { width: '100%', paddingTop: 4, paddingHorizontal: 2, gap: 4 },
  feedbackRow: { width: '100%', minWidth: 0, minHeight: 46, justifyContent: 'center' },
  actionButton: { width: '100%' },
  bossBar: { width: '100%', alignItems: 'center', gap: 4, marginBottom: 8 },
  bossTrack: { width: '100%', height: 16, borderWidth: 2, borderColor: theme.colors.ink, borderRadius: 10, overflow: 'hidden', backgroundColor: theme.colors.panelInset },
  bossFill: { height: '100%', backgroundColor: theme.colors.coral },
  answerCoin: { position: 'absolute', zIndex: 50, top: '55%', left: '50%', fontSize: 30 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
