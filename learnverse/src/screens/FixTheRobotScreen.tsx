import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { robotImage, sceneImage } from '../assets/media';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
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
  ensureTierUnlocked,
  getConsecutiveCorrectAnswers,
  loadProgress,
  markLevelCompleted,
  recordAttempt,
  saveProgress,
  startLevelAt,
  startLevelAttempt,
} from '../db/repositories/progressRepository';
import { addWalletPoints } from '../db/repositories/walletRepository';
import { PROGRESSION_CONFIG } from '../progression/config';
import { advanceAfterMastery, applyAnswer, isLevelPassed } from '../progression/dda';
import { pointsAwardForAnswer } from '../progression/points';
import { STAGE_LABELS, Stage, Tier } from '../progression/types';
import { speakTeacher, stopNarrator } from '../services/speech';
import { getSettings, saveSettings } from '../db/repositories/settingsRepository';
import { useReduceMotion } from '../hooks/useReduceMotion';
import type { GameParamList } from './gameParamList';
import {
  checkHundredStarTrophy,
  getDailyChestStatus,
  unlockTrophies,
  TrophyId,
} from '../db/repositories/trophyRepository';

type FixTheRobotProps = NativeStackScreenProps<GameParamList, 'Game'>;

type FixError = { type: string; tokenIndex: number; choices: string[]; correctChoice: number };

type FixPayload = {
  type: 'fix_sentence';
  robotLine: string;
  tokens: string[];
  sentenceCorrect: string;
  errors: FixError[];
  mustFix: number;
  glow: boolean;
  sceneImage: string | null;
  sceneEmoji: string;
  tts_sentence: string;
  textbook_ref?: string;
};

const GAME_ID = 'fix_the_robot';
const ROUND_RESULT_DELAY = 900;
/** Hear the sentence, cross out one wrong fix, then cross out two. */
const ROBOT_HINTS: HintSet = ['hear_it', 'remove_wrong', 'remove_two'];
const STAGE_STARS: Record<Stage, string> = { Easy: '★', Normal: '★★', Hard: '★★★' };
const DDA = PROGRESSION_CONFIG.dda;
const BAR_SEGMENTS = DDA.barMax;
const PASS_MARK_SEGMENT = DDA.passSegments - 1;

/** Bar colour per zone: Easy teal, Medium yellow, Hard orange. */
function segmentColor(index: number, active: boolean): string {
  if (!active) return theme.colors.locked;
  if (index <= DDA.easyMax) return theme.colors.mint;
  if (index <= DDA.mediumMax) return theme.colors.yellow;
  return theme.colors.settingsSecondary;
}

export const FixTheRobotScreen: React.FC<FixTheRobotProps> = ({ navigation, route }) => {
  const { celebrate } = useTouchFeedback();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  const deck = useMemo(() => createDeckPicker(), []);

  const [grade, setGrade] = useState<2 | 3>(3);
  const [tier, setTier] = useState<Tier>('Beginner');
  const [level, setLevel] = useState(1);
  const [stage, setStage] = useState<Stage>('Easy');
  const [bar, setBar] = useState(0);
  const [wallet, setWallet] = useState(0);
  const [streak, setStreak] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [roundNonce, setRoundNonce] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [displayTokens, setDisplayTokens] = useState<string[]>([]);
  const [fixed, setFixed] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [chosen, setChosen] = useState<number | null>(null);
  const [removed, setRemoved] = useState<number[]>([]);
  const [roundResult, setRoundResult] = useState<'win' | 'fail' | null>(null);
  const [feedback, setFeedback] = useState('Tap the word that needs a fix.');
  const [hintMessage, setHintMessage] = useState('');
  const [usedHints, setUsedHints] = useState<HintId[]>([]);
  const [ownedHints, setOwnedHints] = useState<Partial<Record<HintId, number>>>({});
  const [freeHints, setFreeHints] = useState(0);
  const [spark, setSpark] = useState(false);
  const [paused, setPaused] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [levelUp, setLevelUp] = useState(false);

  const resolving = useRef(false);
  const handled = useRef(false);
  const usedAnyHint = useRef(false);
  const hadWrong = useRef(false);
  const attempts = useRef(0);
  const correct = useRef(0);
  const pointsEarned = useRef(0);
  const wrongTries = useRef(0);
  const nextRoundTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const levelUpTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sparkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));
  /** True when the round was paused only to visit the hint shop. */
  const shopReturn = useRef(false);

  const payload = questions[roundIndex]?.payload as FixPayload | undefined;
  const question = questions[roundIndex];

  // Fixes are reshuffled for every word that is selected, so the right answer
  // is not always the first button.
  const choiceOrder = useMemo(() => {
    const current = selected === null ? null : payload?.errors.find((item) => item.tokenIndex === selected) ?? null;
    if (!current) return [] as number[];
    const order = current.choices.map((_, index) => index);
    for (let index = order.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(Math.random() * (index + 1));
      [order[index], order[swap]] = [order[swap], order[index]];
    }
    return order;
  }, [payload, selected, roundNonce]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [player, progress, points, winsInARow, settings] = await Promise.all([
          getPlayer(),
          route.params?.tier && route.params.level
            ? startLevelAt(GAME_ID, route.params.tier, route.params.level)
            : startLevelAttempt(GAME_ID),
          getWalletPoints(),
          getConsecutiveCorrectAnswers(),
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
        setStreak(winsInARow);
        setSoundOn(settings.voice_enabled === 1);
        const rows = await getUnseenQuestions(GAME_ID, learnerGrade, progress.tier, progress.level, progress.stage);
        if (!active) return;
        if (rows.length === 0) {
          setLoadError(true);
        } else {
          setQuestions(rows);
          setRoundNonce((value) => value + 1);
        }
      } catch (error) {
        console.error('Unable to start Fix the Robot:', error);
        if (active) setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [route.params?.tier, route.params?.level]);

  useEffect(() => () => {
    if (nextRoundTimer.current) clearTimeout(nextRoundTimer.current);
    if (levelUpTimer.current) clearTimeout(levelUpTimer.current);
    if (sparkTimer.current) clearTimeout(sparkTimer.current);
    void stopNarrator();
  }, []);

  useEffect(() => {
    if (questions.length === 0) return;
    if (nextRoundTimer.current) clearTimeout(nextRoundTimer.current);
    const index = deck(`${tier}/${level}/${stage}/${roundNonce}`, questions.length);
    const row = questions[index];
    const data = row?.payload as FixPayload | undefined;
    if (!data) return;
    void markQuestionSeen(row.id);
    setRoundIndex(index);
    setDisplayTokens(data.tokens);
    setFixed([]);
    setSelected(null);
    setChosen(null);
    setRemoved([]);
    setRoundResult(null);
    setUsedHints([]);
    setHintMessage('');
    resolving.current = false;
    wrongTries.current = 0;
    setFeedback('Tap the word that needs a fix.');
  }, [questions, roundNonce, deck, tier, level, stage]);

  const finishRound = useCallback(async (won: boolean) => {
    if (resolving.current || handled.current) return;
    const current = question;
    if (!current) return;
    resolving.current = true;
    setRoundResult(won ? 'win' : 'fail');
    setSelected(null);

    attempts.current += 1;
    if (won) correct.current += 1;
    else hadWrong.current = true;

    try {
      const progress = await loadProgress(GAME_ID);
      const outcome = applyAnswer(progress, won);
      await recordAttempt(GAME_ID, tier, level, stage, current.id, won);

      let award = 0;
      if (won) {
        const streakBefore = await getConsecutiveCorrectAnswers();
        setStreak(streakBefore);
        award = pointsAwardForAnswer(true, streakBefore - 1);
        await addWalletPoints(award, 'game_reward');
        pointsEarned.current += award;
        setWallet((value) => value + award);
        setFeedback('Robot repaired! Great proofreading!');
        void speakTeacher('Robot repaired! Great proofreading!');
        celebrate();
      } else {
        setFeedback('Two tries used. The robot will show another sentence.');
        void speakTeacher('Good try. Here is another sentence.');
      }

      await saveProgress(GAME_ID, outcome.state);
      setBar(outcome.state.barSegments);
      if (outcome.stageChange === 'up') {
        setLevelUp(true);
        void speakTeacher('Level up!');
        if (levelUpTimer.current) clearTimeout(levelUpTimer.current);
        levelUpTimer.current = setTimeout(() => setLevelUp(false), 1600);
      }
      setStage(outcome.state.stage);

      if (isLevelPassed(outcome.state.barSegments)) {
        handled.current = true;
        const accuracy = attempts.current > 0 ? correct.current / attempts.current : 0;
        await markLevelCompleted(GAME_ID, tier, level, accuracy);
        const advance = advanceAfterMastery(outcome.state);
        if (advance.unlockedTier) await ensureTierUnlocked(GAME_ID, advance.unlockedTier);
        await saveProgress(GAME_ID, advance.state);
        const trophyCandidates: TrophyId[] = ['first_win'];
        if (outcome.state.barSegments === 12 && !hadWrong.current && !usedAnyHint.current) {
          trophyCandidates.push('perfect_round');
        }
        if (!usedAnyHint.current) trophyCandidates.push('no_hint_hero');
        if (level === 10) {
          trophyCandidates.push(
            tier === 'Beginner' ? 'beginner_cleared'
              : tier === 'Intermediate' ? 'intermediate_cleared'
                : 'advanced_cleared'
          );
        }
        const newlyUnlocked = await unlockTrophies(trophyCandidates);
        if (await checkHundredStarTrophy()) newlyUnlocked.push('hundred_stars');
        navigation.navigate('Celebration', {
          gameTitle: 'Fix the Robot',
          level,
          pointsAwarded: pointsEarned.current,
          gameId: GAME_ID,
          tier,
          nextTier: advance.state.tier,
          nextLevel: advance.state.level,
          trophyIds: newlyUnlocked,
        });
        return;
      }

      const nextStage = outcome.state.stage;
      const rows = nextStage === stage
        ? questions
        : await getUnseenQuestions(GAME_ID, grade, tier, level, nextStage);
      nextRoundTimer.current = setTimeout(() => {
        setQuestions(rows.length > 0 ? rows : questions);
        setRoundNonce((value) => value + 1);
      }, ROUND_RESULT_DELAY);
    } catch (error) {
      console.error('Unable to save Fix the Robot answer:', error);
      setFeedback('That round could not be saved. Please try again.');
      resolving.current = false;
    }
  }, [celebrate, grade, level, navigation, question, questions, stage, tier]);

  const doShake = () => {
    if (reduceMotion) return;
    shake.value = withSequence(
      withTiming(-6, { duration: 45 }),
      withTiming(6, { duration: 55 }),
      withTiming(-6, { duration: 55 }),
      withTiming(0, { duration: 45 })
    );
  };

  const sparkOnce = () => {
    setSpark(true);
    if (sparkTimer.current) clearTimeout(sparkTimer.current);
    sparkTimer.current = setTimeout(() => setSpark(false), 700);
  };

  const selectToken = (index: number) => {
    if (!payload || roundResult) return;
    if (fixed.includes(index)) return;
    const error = payload.errors.find((item) => item.tokenIndex === index);
    if (!error) {
      doShake();
      setFeedback('That word looks fine. Tap a word that needs a fix.');
      return;
    }
    setSelected(index);
    setChosen(null);
    setRemoved([]);
    setHintMessage('');
    setFeedback(`Pick the best fix for "${displayTokens[index]}".`);
  };

  const applyFix = () => {
    if (!payload || roundResult || selected === null) {
      setFeedback('Tap a word first, then choose a fix.');
      return;
    }
    const error = payload.errors.find((item) => item.tokenIndex === selected);
    if (!error) return;
    if (chosen === null) {
      setFeedback('Choose one of the three fixes first.');
      return;
    }
    const fix = error.choices[chosen];
    if (fix === error.choices[error.correctChoice]) {
      const next = [...fixed, selected];
      setDisplayTokens((tokens) => tokens.map((token, index) => (index === selected ? fix : token)));
      setFixed(next);
      setSelected(null);
      setChosen(null);
      setRemoved([]);
      sparkOnce();
      celebrate();
      if (next.length >= payload.mustFix) {
        void finishRound(true);
      } else {
        setFeedback(`Good fix! Found ${next.length} of ${payload.mustFix}.`);
      }
    } else {
      wrongTries.current += 1;
      doShake();
      if (wrongTries.current >= 2) {
        void finishRound(false);
      } else {
        setChosen(null);
        setFeedback('Not quite. One try left for this sentence.');
      }
    }
  };

  const useHint = async (id: HintId) => {
    if (!payload || roundResult || usedHints.includes(id)) return;
    if (id === 'remove_wrong' && selected === null) {
      setHintMessage('Tap a word first, then use Remove Wrong.');
      return;
    }
    try {
      const result = await spendHint(id);
      if (result === 'none') {
        setHintMessage('No hints left. Buy more in the Hint Shop.');
        await refreshHints();
        return;
      }
      setUsedHints((current) => [...current, id]);
      usedAnyHint.current = true;
      setHintMessage('');
      if (id === 'hear_it') {
        setFeedback('Listen to the robot read the sentence.');
        void speakTeacher(payload.tts_sentence, { pitch: 1.15, rate: 0.85 });
      } else if (id === 'remove_wrong') {
        const error = payload.errors.find((item) => item.tokenIndex === selected);
        const wrongChoice = error?.choices.findIndex(
          (choice, index) => index !== error.correctChoice && !removed.includes(index)
        ) ?? -1;
        if (error && wrongChoice >= 0) {
          setRemoved((current) => [...current, wrongChoice]);
          setFeedback('Remove Wrong took away one wrong fix.');
        } else {
          setFeedback('Tap another word, then try Remove Wrong again.');
        }
      } else {
        const error = payload.errors.find((item) => item.tokenIndex === selected);
        const wrongChoices = (error?.choices ?? [])
          .map((choice, index) => index)
          .filter((index) => index !== error?.correctChoice && !removed.includes(index))
          .slice(0, 2);
        if (wrongChoices.length > 0) {
          setRemoved((current) => [...current, ...wrongChoices]);
          setFeedback(`Remove Two took away ${wrongChoices.length} wrong fix${wrongChoices.length > 1 ? 'es' : ''}.`);
        } else {
          setFeedback('Tap another word, then try Remove Two again.');
        }
      }
      await refreshHints();
    } catch (error) {
      console.error('Unable to use Fix the Robot hint:', error);
      setHintMessage('That hint could not be used. Please try again.');
    }
  };

  const refreshHints = useCallback(async () => {
    try {
      const [owned, chest] = await Promise.all([getOwnedHints(), getDailyChestStatus()]);
      setOwnedHints(owned);
      setFreeHints(chest.freeHints);
    } catch (error) {
      console.error('Unable to read the hint inventory:', error);
    }
  }, []);

  /** Hints come from the shop, so an empty badge sends the learner there. */
  const openHintShop = () => {
    void stopNarrator();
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

  const openPause = () => { void stopNarrator(); setPaused(true); setPauseOpen(true); };
  const closePause = () => { setPauseOpen(false); setPaused(false); };

  /** Leave the game cleanly: stop every timer and return to the level path. */
  const quitGame = () => {
    setPauseOpen(false);
    setPaused(false);
    resolving.current = false;
    if (nextRoundTimer.current) clearTimeout(nextRoundTimer.current);
    if (levelUpTimer.current) clearTimeout(levelUpTimer.current);
    if (sparkTimer.current) clearTimeout(sparkTimer.current);
    void stopNarrator();
    navigation.popTo('LearningPath', { gameId: GAME_ID });
  };

  if (loading) {
    return (
      <ScreenContainer>
        <View style={styles.centered}>
          <LexiBubble pose="thinking" size={96} message="Waking up the robot..." textSize={14} />
        </View>
      </ScreenContainer>
    );
  }

  if (loadError || !payload) {
    return (
      <ScreenContainer>
        <View style={styles.centered}>
          <LexiBubble pose="worried" size={96} message="Fix the Robot has no rounds for this level yet." textSize={14} />
          <GameButton label="Back to path" variant="yellow" height={52} width="70%" onPress={() => navigation.goBack()} />
        </View>
      </ScreenContainer>
    );
  }

  const error = selected === null ? null : payload.errors.find((item) => item.tokenIndex === selected) ?? null;
  const found = fixed.length;
  const canFix = selected !== null && chosen !== null && !roundResult;
  const sceneArt = sceneImage(payload.sceneImage);
  const unfixed = payload.errors.some((item) => !fixed.includes(item.tokenIndex));
  const robotArt = robotImage(roundResult === 'win' ? 'celebrate' : unfixed ? 'glitch' : 'fixed');

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Pressable onPress={openPause} style={styles.pauseButton} accessibilityRole="button" accessibilityLabel="Pause game">
          <CartoonText size={13} color={theme.colors.ink} mode="simple">PAUSE</CartoonText>
        </Pressable>
        <View style={styles.titlePill}>
          <CartoonText size={16} color={theme.colors.ink} mode="outline" numberOfLines={1}>
            {`Fix the Robot · L${level}`}
          </CartoonText>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.hudRow}>
        <View style={styles.hudPill}>
          <CartoonText size={10} color={theme.colors.ink} mode="simple">Points</CartoonText>
          <CartoonText size={15} color={theme.colors.ink} mode="simple">{String(wallet)}</CartoonText>
        </View>
        <View style={styles.hudPill}>
          <CartoonText size={10} color={theme.colors.ink} mode="simple">Level</CartoonText>
          <CartoonText size={15} color={theme.colors.ink} mode="simple">{String(level)}</CartoonText>
        </View>
        <View style={styles.hudPill}>
          <CartoonText size={10} color={theme.colors.ink} mode="simple">Streak</CartoonText>
          <CartoonText size={15} color={theme.colors.ink} mode="simple">{String(streak)}</CartoonText>
        </View>
      </View>

      <View style={styles.barRow}>
        <View style={[styles.stagePill, stage === 'Hard' ? styles.stagePillHard : stage === 'Normal' ? styles.stagePillMedium : styles.stagePillEasy]}>
          <CartoonText size={12} color={theme.colors.ink} mode="simple">{`${STAGE_LABELS[stage]} ${STAGE_STARS[stage]}`}</CartoonText>
        </View>
        <View style={styles.bar}>
          {Array.from({ length: BAR_SEGMENTS }, (_, index) => (
            <View
              key={index}
              style={[
                styles.segment,
                { backgroundColor: segmentColor(index, index < bar) },
                index === PASS_MARK_SEGMENT && styles.passSegment,
              ]}
            />
          ))}
        </View>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.sceneCard}>
          <View style={styles.scenePicture}>
            {sceneArt ? (
              <Image source={sceneArt} style={styles.sceneArt} resizeMode="contain" />
            ) : (
              <CartoonText size={40} color={theme.colors.ink} mode="simple">{payload.sceneEmoji || '📘'}</CartoonText>
            )}
          </View>
          <View style={styles.robotWrap}>
            <View style={[styles.robot, spark && styles.robotSpark]}>
              {robotArt ? (
                <Image source={robotArt} style={styles.robotArt} resizeMode="contain" />
              ) : (
                <CartoonText size={40} color={theme.colors.ink} mode="simple">🤖</CartoonText>
              )}
            </View>
            {spark ? (
              <View style={styles.sparkBadge}>
                <CartoonText size={16} color={theme.colors.ink} mode="simple">✨</CartoonText>
              </View>
            ) : null}
          </View>
        </View>

        <Animated.View style={[styles.sentenceCard, shakeStyle]}>
          <View style={styles.sentenceHeader}>
            <CartoonText size={13} color={theme.colors.cream} mode="simple">The robot says:</CartoonText>
            <View style={styles.foundBadge}>
              <CartoonText size={12} color={theme.colors.ink} mode="simple">{`Found ${found} of ${payload.mustFix}`}</CartoonText>
            </View>
          </View>
          <View style={styles.tokenWrap}>
            {displayTokens.map((token, index) => {
              const isFixed = fixed.includes(index);
              const isError = payload.errors.some((item) => item.tokenIndex === index);
              const isSelected = selected === index;
              const glowNow = payload.glow && isError && !isFixed;
              return (
                <Pressable
                  key={`${token}-${index}`}
                  onPress={() => selectToken(index)}
                  disabled={Boolean(roundResult) || isFixed}
                  style={[
                    styles.token,
                    isFixed && styles.tokenFixed,
                    isSelected && styles.tokenSelected,
                    glowNow && styles.tokenGlow,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={isFixed ? `${token}, fixed` : token}
                >
                  <CartoonText size={16} color={theme.colors.ink} mode="simple">{token}</CartoonText>
                </Pressable>
              );
            })}
          </View>
          {levelUp ? (
            <View style={styles.levelUpBadge}>
              <CartoonText size={15} color={theme.colors.ink} mode="outline">Level up!</CartoonText>
            </View>
          ) : null}
        </Animated.View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        <View style={styles.fixPanel}>
          {error ? (
            <>
              <CartoonText size={14} color={theme.colors.ink} mode="simple">
                {`Fix the word "${displayTokens[error.tokenIndex]}"`}
              </CartoonText>
              <View style={styles.choiceRow}>
                {choiceOrder.map((index) => {
                  const choice = error.choices[index];
                  const gone = removed.includes(index);
                  return (
                    <Pressable
                      key={`${choice}-${index}`}
                      onPress={() => !gone && setChosen(index)}
                      disabled={gone || Boolean(roundResult)}
                      style={[
                        styles.choice,
                        chosen === index && styles.choiceChosen,
                        gone && styles.choiceGone,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={gone ? `${choice}, removed` : choice}
                    >
                      <CartoonText size={16} color={theme.colors.ink} mode="simple" numberOfLines={1}>{choice}</CartoonText>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : (
            <CartoonText size={13} color={theme.colors.ink} mode="simple" style={styles.fixHint}>
              Tap a word in the robot's sentence. Then choose the best fix.
            </CartoonText>
          )}
        </View>

        <View style={styles.feedbackRow}>
          <LexiBubble
            pose={roundResult === 'win' ? 'cheer' : roundResult === 'fail' ? 'worried' : 'thinking'}
            size={42}
            message={hintMessage || feedback}
            textSize={11}
          />
        </View>

        <HintBar
          hints={ROBOT_HINTS}
          owned={ownedHints}
          freeHints={freeHints}
          used={usedHints}
          disabled={Boolean(roundResult) || paused}
          onUse={(id) => void useHint(id)}
          onNeedHints={openHintShop}
        />

        <GameButton
          label={roundResult === 'win' ? 'Fixed!' : roundResult === 'fail' ? 'Next sentence' : 'FIX IT'}
          variant={roundResult === 'fail' ? 'orange' : 'yellow'}
          height={56}
          textSize={20}
          onPress={applyFix}
          disabled={!canFix}
        />
      </View>

      <GamePauseOverlay
        visible={pauseOpen}
        soundOn={soundOn}
        onResume={closePause}
        onToggleSound={() => {
          const next = soundOn ? 0 : 1;
          void saveSettings({ voice_enabled: next })
            .then(() => setSoundOn(next === 1))
            .catch((saveError) => console.error('Unable to change sound:', saveError));
        }}
        onQuit={quitGame}
      />
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { minHeight: 52, width: '100%', flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerSpacer: { width: 64 },
  titlePill: { flex: 1, minWidth: 0, minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, borderRadius: 18, borderWidth: 3, borderBottomWidth: 5, borderColor: theme.colors.ink, backgroundColor: theme.colors.yellow },
  pauseButton: { width: 64, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 2, borderColor: theme.colors.ink, backgroundColor: theme.colors.yellow },
  hudRow: { flexDirection: 'row', alignItems: 'center', width: '100%', gap: 6, marginTop: 6 },
  hudPill: { flex: 1, minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 8, borderRadius: 12, borderWidth: 2, borderColor: theme.colors.ink, backgroundColor: theme.colors.panelInset },
  barRow: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, marginBottom: 6 },
  stagePill: { minWidth: 80, height: 32, paddingHorizontal: 10, borderRadius: 16, borderWidth: 3, borderColor: theme.colors.ink, alignItems: 'center', justifyContent: 'center' },
  stagePillEasy: { backgroundColor: theme.colors.mint },
  stagePillMedium: { backgroundColor: theme.colors.yellow },
  stagePillHard: { backgroundColor: theme.colors.settingsSecondary },
  bar: { flex: 1, height: 22, flexDirection: 'row', gap: 2, padding: 3, borderWidth: 2, borderColor: theme.colors.ink, borderRadius: 11, backgroundColor: theme.colors.panelInset },
  segment: { flex: 1, borderRadius: 5 },
  passSegment: { borderLeftWidth: 3, borderLeftColor: theme.colors.ink },
  scroll: { flex: 1, width: '100%' },
  scrollContent: { paddingTop: 2, paddingBottom: 8, gap: 8 },
  sceneCard: { flexDirection: 'row', alignItems: 'center', gap: 10, width: '100%', padding: 10, borderRadius: 20, borderWidth: 3, borderBottomWidth: 5, borderColor: theme.colors.panelRim, backgroundColor: theme.colors.panel },
  scenePicture: { flex: 1, minHeight: 96, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 2, borderColor: theme.colors.panelRim, backgroundColor: theme.colors.sky },
  sceneArt: { width: '100%', height: 92 },
  robotWrap: { width: 96, alignItems: 'center', justifyContent: 'center' },
  robot: { width: 80, height: 80, alignItems: 'center', justifyContent: 'center', borderRadius: 18, borderWidth: 3, borderColor: theme.colors.panelRim, backgroundColor: theme.colors.violet },
  robotArt: { width: 74, height: 74 },
  robotSpark: { borderColor: theme.colors.rewardStar },
  sparkBadge: { position: 'absolute', top: 0, right: 2 },
  sentenceCard: { width: '100%', gap: 10, padding: 12, borderRadius: 20, borderWidth: 3, borderBottomWidth: 5, borderColor: theme.colors.panelRim, backgroundColor: theme.colors.ink },
  sentenceHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  foundBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: theme.colors.panel },
  tokenWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  token: { minHeight: 48, minWidth: 48, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 3, borderColor: theme.colors.panelRim, backgroundColor: theme.colors.cream },
  tokenFixed: { backgroundColor: theme.colors.mint, borderColor: theme.colors.goConfirmDark },
  tokenSelected: { backgroundColor: theme.colors.closeError, borderColor: theme.colors.closeErrorDark },
  tokenGlow: { borderColor: theme.colors.yellow, borderWidth: 4 },
  levelUpBadge: { alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, borderWidth: 3, borderColor: theme.colors.ink, backgroundColor: theme.colors.rewardStar },
  fixPanel: { width: '100%', gap: 10, padding: 12, borderRadius: 20, borderWidth: 3, borderBottomWidth: 5, borderColor: theme.colors.ink, backgroundColor: theme.colors.cream },
  fixHint: { textAlign: 'center', lineHeight: 20 },
  choiceRow: { flexDirection: 'row', gap: 8 },
  choice: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, borderRadius: 14, borderWidth: 3, borderBottomWidth: 5, borderColor: theme.colors.ink, backgroundColor: theme.colors.mint },
  choiceChosen: { borderColor: theme.colors.rewardStar, backgroundColor: theme.colors.yellow },
  choiceGone: { opacity: 0.35 },
  feedbackRow: { width: '100%' },
  footer: { width: '100%', gap: 8, paddingTop: 8 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, width: '100%' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(27,27,47,0.7)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  modalCard: { width: '100%', maxWidth: 340, gap: 12, backgroundColor: theme.colors.panel, borderRadius: 22, borderWidth: 3, borderColor: theme.colors.panelRim, padding: 20 },
});
