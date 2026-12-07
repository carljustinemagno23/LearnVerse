import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { CurrencyPill } from '../components/CurrencyPill';
import { CartoonText } from '../components/CartoonText';
import { LexiBubble } from '../components/Lexi';
import { useTouchFeedback } from '../components/GloveOverlay';
import { theme } from '../theme';
import { createDeckPicker } from '../games/deckPicker';
import { getPlayer, getWalletPoints } from '../db/repositories';
import { getQuestions, Question } from '../db/repositories/contentRepository';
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
import { advanceAfterMastery, applyAnswer, isLevelPassed } from '../progression/dda';
import { pointsAwardForAnswer } from '../progression/points';
import { Stage, Tier } from '../progression/types';
import { speakTeacher, stopNarrator } from '../services/speech';
import HINTS_CONFIG from '../config/hints.json';
import { getSettings, saveSettings } from '../db/repositories/settingsRepository';
import {
  checkHundredStarTrophy,
  payForHint,
  unlockTrophies,
  TrophyId,
} from '../db/repositories/trophyRepository';
import { useReduceMotion } from '../hooks/useReduceMotion';

export type StarGameParamList = {
  Game: { gameId: string; tier?: Tier; level?: number } | undefined;
  Celebration: {
    gameTitle?: string;
    level?: number;
    pointsAwarded?: number;
    message?: string;
    gameId?: string;
    tier?: Tier;
    nextTier?: Tier;
    nextLevel?: number;
    trophyIds?: string[];
  } | undefined;
  LearningPath: { gameId: string } | undefined;
};

type StarCatcherProps = NativeStackScreenProps<StarGameParamList, 'Game'>;

type Star = { word: string; match: boolean; emoji?: string };

type StarPayload = {
  type: 'catch_rhyme';
  rime: string;
  mustCatch: number;
  showPicture: boolean;
  fallSeconds: number;
  starsOnScreen: number;
  stars: Star[];
  starClueWord: string;
  tts_prompt?: string;
};

const GAME_ID = 'star_catcher';
const STAR_SIZE = 84;
const ROUND_RESULT_DELAY = 900;
const HINT_KEYS = ['hear_it', 'reading_note', 'star_clue'] as const;
const HINT_LABELS: Record<(typeof HINT_KEYS)[number], string> = {
  hear_it: 'Hear It',
  reading_note: 'Freeze',
  star_clue: 'Star Clue',
};
const STAR_FILLS = [theme.colors.yellow, theme.colors.lexiOrange, theme.colors.white];

const STAGE_LABELS: Record<Stage, string> = { Easy: 'Easy', Normal: 'Medium', Hard: 'Hard' };

interface FallingStarProps {
  star: Star;
  index: number;
  count: number;
  progress: SharedValue<number>;
  fieldWidth: number;
  fieldHeight: number;
  showPicture: boolean;
  glowing: boolean;
  caught: boolean;
  disabled: boolean;
  reduceMotion: boolean;
  onPress: (star: Star) => void;
}

const FallingStar: React.FC<FallingStarProps> = ({
  star,
  index,
  count,
  progress,
  fieldWidth,
  fieldHeight,
  showPicture,
  glowing,
  caught,
  disabled,
  reduceMotion,
  onPress,
}) => {
  const lane = fieldWidth / Math.max(1, count);
  const left = Math.max(4, Math.min(fieldWidth - STAR_SIZE - 4, lane * index + lane / 2 - STAR_SIZE / 2));
  const stagger = (index % 3) * 52;
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(progress.value, [0, 1], [-STAR_SIZE - stagger, fieldHeight + STAR_SIZE]) },
    ],
  }));
  const staticTop = 16 + (index % 3) * ((fieldHeight - STAR_SIZE - 32) / 3);

  return (
    <Animated.View
      style={[
        styles.starWrapper,
        { left, width: STAR_SIZE },
        reduceMotion ? { top: Math.max(8, staticTop) } : animatedStyle,
      ]}
    >
      <Pressable
        onPress={() => onPress(star)}
        disabled={disabled}
        style={[
          styles.star,
          { backgroundColor: STAR_FILLS[index % STAR_FILLS.length] },
          glowing && styles.starGlow,
          caught && styles.starCaught,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`${star.word}${star.match ? ', rhymes' : ''}`}
      >
        {showPicture && star.emoji ? (
          <CartoonText size={20} color={theme.colors.ink} mode="simple">{star.emoji}</CartoonText>
        ) : null}
        <CartoonText size={star.word.length > 5 ? 13 : 16} color={theme.colors.ink} mode="simple" numberOfLines={1}>
          {star.word}
        </CartoonText>
      </Pressable>
    </Animated.View>
  );
};

export const StarCatcherScreen: React.FC<StarCatcherProps> = ({ navigation, route }) => {
  const { celebrate } = useTouchFeedback();
  const reduceMotion = useReduceMotion();
  const insets = useSafeAreaInsets();
  const deck = useMemo(() => createDeckPicker(), []);

  const [grade, setGrade] = useState<2 | 3>(3);
  const [tier, setTier] = useState<Tier>('Beginner');
  const [level, setLevel] = useState(1);
  const [stage, setStage] = useState<Stage>('Easy');
  const [bar, setBar] = useState(0);
  const [wallet, setWallet] = useState(0);
  const [soundOn, setSoundOn] = useState(true);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [roundIndex, setRoundIndex] = useState(0);
  const [roundNonce, setRoundNonce] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [caught, setCaught] = useState<string[]>([]);
  const [roundResult, setRoundResult] = useState<'win' | 'fail' | null>(null);
  const [feedback, setFeedback] = useState('Catch the stars that rhyme!');
  const [hintMessage, setHintMessage] = useState('');
  const [usedHints, setUsedHints] = useState<string[]>([]);
  const [clueWord, setClueWord] = useState<string | null>(null);
  const [frozen, setFrozen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(9);
  const [levelUp, setLevelUp] = useState(false);
  const [field, setField] = useState({ width: 320, height: 380 });

  const fall = useSharedValue(0);
  const roundDeadline = useRef(0);
  const pauseStartedAt = useRef(0);
  const resolving = useRef(false);
  const handled = useRef(false);
  const usedAnyHint = useRef(false);
  const hadWrong = useRef(false);
  const attempts = useRef(0);
  const correct = useRef(0);
  const pointsEarned = useRef(0);
  const roundTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const freezeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const levelUpTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soundRef = useRef(true);
  const reduceMotionRef = useRef(reduceMotion);

  useEffect(() => { soundRef.current = soundOn; }, [soundOn]);
  useEffect(() => { reduceMotionRef.current = reduceMotion; }, [reduceMotion]);

  const payload = questions[roundIndex]?.payload as StarPayload | undefined;
  const question = questions[roundIndex];
  const hintCatalog = grade === 2 ? HINTS_CONFIG.grade2.hints : HINTS_CONFIG.grade3.hints;
  const hintCosts = HINT_KEYS.map((key) => ({
    key,
    label: HINT_LABELS[key],
    cost: hintCatalog.find((hint) => hint.key === key)?.cost ?? 0,
  }));

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [player, progress, points, settings] = await Promise.all([
          getPlayer(),
          route.params?.tier && route.params.level
            ? startLevelAt(GAME_ID, route.params.tier, route.params.level)
            : startLevelAttempt(GAME_ID),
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
        const rows = await getQuestions(GAME_ID, learnerGrade, progress.tier, progress.level, progress.stage);
        if (!active) return;
        if (rows.length === 0) {
          setLoadError(true);
        } else {
          setQuestions(rows);
          setRoundNonce((current) => current + 1);
        }
      } catch (error) {
        console.error('Unable to start Star Catcher:', error);
        if (active) setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [route.params?.tier, route.params?.level]);

  useEffect(() => () => {
    if (roundTimer.current) clearTimeout(roundTimer.current);
    if (freezeTimer.current) clearTimeout(freezeTimer.current);
    if (levelUpTimer.current) clearTimeout(levelUpTimer.current);
    cancelAnimation(fall);
    void stopNarrator();
  }, [fall]);

  // Start one round whenever a fresh deck of questions arrives.
  useEffect(() => {
    if (questions.length === 0) return;
    if (roundTimer.current) clearTimeout(roundTimer.current);
    if (freezeTimer.current) clearTimeout(freezeTimer.current);
    const index = deck(`${tier}/${level}/${stage}/${roundNonce}`, questions.length);
    const row = questions[index];
    const data = row?.payload as StarPayload | undefined;
    if (!data) return;
    setRoundIndex(index);
    setCaught([]);
    setRoundResult(null);
    setClueWord(null);
    setFrozen(false);
    setUsedHints([]);
    setHintMessage('');
    resolving.current = false;
    const duration = Math.max(2, data.fallSeconds) * 1000;
    roundDeadline.current = Date.now() + duration;
    setSecondsLeft(Math.ceil(duration / 1000));
    setFeedback(`Catch ${data.mustCatch} words that end like ${data.rime.replace('-', '')}.`);
    fall.value = 0;
    if (!reduceMotionRef.current) {
      fall.value = withTiming(1, { duration, easing: Easing.linear });
    }
    if (soundRef.current && data.tts_prompt) void speakTeacher(data.tts_prompt, { rate: 0.9 });
  }, [questions, roundNonce, deck, fall]);

  // Freeze / pause keep the round deadline honest.
  useEffect(() => {
    if (paused) {
      pauseStartedAt.current = Date.now();
      cancelAnimation(fall);
      return;
    }
    if (pauseStartedAt.current > 0) {
      const spent = Date.now() - pauseStartedAt.current;
      pauseStartedAt.current = 0;
      roundDeadline.current += spent;
      const remaining = Math.max(200, roundDeadline.current - Date.now());
      fall.value = withTiming(1, { duration: remaining, easing: Easing.linear });
    }
  }, [paused, fall]);

  const finishRound = useCallback(async (won: boolean) => {
    if (resolving.current || handled.current) return;
    const current = question;
    if (!current) return;
    resolving.current = true;
    cancelAnimation(fall);
    setRoundResult(won ? 'win' : 'fail');
    setFrozen(false);
    if (freezeTimer.current) clearTimeout(freezeTimer.current);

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
        award = pointsAwardForAnswer(true, streakBefore - 1);
        await addWalletPoints(award, 'game_reward');
        pointsEarned.current += award;
        setWallet((value) => value + award);
        setFeedback('Nice catch!');
        void speakTeacher('Nice catch! Great reading!');
        celebrate();
      } else {
        setFeedback('That star did not rhyme. Try the next one!');
        void speakTeacher('Good try. Let us catch the next one.');
      }

      await saveProgress(GAME_ID, outcome.state);
      setBar(outcome.state.barSegments);
      if (outcome.stageChange === 'up') {
        setLevelUp(true);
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
          gameTitle: GAME_ID,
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
        : await getQuestions(GAME_ID, grade, tier, level, nextStage);
      roundTimer.current = setTimeout(() => {
        setQuestions(rows.length > 0 ? rows : questions);
        setRoundNonce((value) => value + 1);
      }, ROUND_RESULT_DELAY);
    } catch (error) {
      console.error('Unable to save Star Catcher answer:', error);
      setFeedback('That round could not be saved. Please try again.');
      resolving.current = false;
    }
  }, [
    celebrate, fall, grade, level, navigation, question, questions, stage, tier,
  ]);

  // Round countdown. The round is lost when the stars reach the bottom.
  useEffect(() => {
    if (!payload || roundResult || paused || pauseOpen || frozen) return;
    const timer = setInterval(() => {
      const remaining = roundDeadline.current - Date.now();
      setSecondsLeft(Math.max(0, Math.ceil(remaining / 1000)));
      if (remaining <= 0) {
        clearInterval(timer);
        void finishRound(false);
      }
    }, 250);
    return () => clearInterval(timer);
  }, [payload, roundResult, paused, pauseOpen, frozen, finishRound]);

  const onStarPress = (star: Star) => {
    if (!payload || roundResult || paused || resolving.current) return;
    if (star.match) {
      if (caught.includes(star.word)) return;
      const next = [...caught, star.word];
      setCaught(next);
      if (next.length >= payload.mustCatch) {
        void finishRound(true);
      } else {
        setFeedback(`${next.length} of ${payload.mustCatch} caught. Keep going!`);
      }
    } else {
      void finishRound(false);
    }
  };

  const useHint = async (key: (typeof HINT_KEYS)[number]) => {
    if (!payload || roundResult || usedHints.includes(key)) return;
    const cost = hintCosts.find((hint) => hint.key === key)?.cost ?? 0;
    try {
      const payment = await payForHint(cost);
      if (!payment.paid) {
        setHintMessage(`You need ${cost} stars for ${HINT_LABELS[key]}.`);
        return;
      }
      setWallet(payment.balance);
      setUsedHints((current) => [...current, key]);
      usedAnyHint.current = true;
      setHintMessage('');
      if (key === 'hear_it') {
        const rime = payload.rime.replace('-', '');
        setFeedback(`Words that rhyme with ${rime} end in ${rime}.`);
        void speakTeacher(`Catch words that end with ${rime}.`, { pitch: 1.1, rate: 0.85 });
      } else if (key === 'reading_note') {
        setFrozen(true);
        setFeedback('Freeze! The stars are still for 3 seconds.');
        cancelAnimation(fall);
        if (freezeTimer.current) clearTimeout(freezeTimer.current);
        freezeTimer.current = setTimeout(() => {
          setFrozen(false);
          roundDeadline.current += 3000;
          const remaining = Math.max(200, roundDeadline.current - Date.now());
          fall.value = withTiming(1, { duration: remaining, easing: Easing.linear });
        }, 3000);
      } else {
        setClueWord(payload.starClueWord);
        setFeedback(`Star Clue: ${payload.starClueWord} ends like ${payload.rime.replace('-', '')}.`);
      }
    } catch (error) {
      console.error('Unable to use Star Catcher hint:', error);
      setHintMessage('That hint could not be used. Please try again.');
    }
  };

  const openPause = () => { setPaused(true); setPauseOpen(true); };
  const closePause = () => { setPauseOpen(false); setPaused(false); };

  if (loading) {
    return (
      <ScreenContainer>
        <View style={styles.centered}>
          <LexiBubble pose="thinking" size={96} message="Getting the stars ready..." textSize={14} />
        </View>
      </ScreenContainer>
    );
  }

  if (loadError || !payload) {
    return (
      <ScreenContainer>
        <View style={styles.centered}>
          <LexiBubble pose="worried" size={96} message="Star Catcher has no rounds for this level yet." textSize={14} />
          <GameButton label="Back to path" variant="yellow" height={52} width="70%" onPress={() => navigation.goBack()} />
        </View>
      </ScreenContainer>
    );
  }

  const rime = payload.rime.replace('-', '');

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Pressable onPress={openPause} style={styles.pauseButton} accessibilityRole="button" accessibilityLabel="Pause game">
          <CartoonText size={15} color={theme.colors.ink} mode="simple">PAUSE</CartoonText>
        </Pressable>
        <CartoonText size={16} color={theme.colors.text} mode="outline" style={styles.levelLabel}>{`${tier} · L${level}`}</CartoonText>
        <Pressable onPress={() => navigation.goBack()} style={styles.exit} accessibilityRole="button" accessibilityLabel="Quit level">
          <CartoonText size={15} color={theme.colors.ink} mode="simple">QUIT</CartoonText>
        </Pressable>
      </View>

      <View style={styles.counterRow}>
        <CurrencyPill points={wallet} />
      </View>

      <View style={styles.hud}>
        <View style={styles.stagePill}>
          <CartoonText size={13} color={theme.colors.ink} mode="simple">{STAGE_LABELS[stage]}</CartoonText>
        </View>
        <View style={styles.timer}>
          <CartoonText size={16} color={theme.colors.ink} mode="simple">{`${secondsLeft}s`}</CartoonText>
        </View>
        <View style={styles.bar}>
          {Array.from({ length: 12 }, (_, index) => (
            <View key={index} style={[styles.segment, index < bar && styles.segmentActive, index === 8 && styles.passSegment]} />
          ))}
        </View>
      </View>

      <View style={styles.targetCard}>
        <CartoonText size={14} color={theme.colors.ink} mode="simple">Catch stars ending in</CartoonText>
        <CartoonText size={26} color={theme.colors.ink} mode="outline">{rime}</CartoonText>
        <CartoonText size={13} color={theme.colors.ink} mode="simple">{`${caught.length} of ${payload.mustCatch} caught`}</CartoonText>
      </View>

      <View
        style={styles.playArea}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          if (width > 0 && height > 0) setField({ width, height });
        }}
      >
        {payload.stars.map((star, index) => (
          <FallingStar
            key={`${star.word}-${index}`}
            star={star}
            index={index}
            count={payload.stars.length}
            progress={fall}
            fieldWidth={field.width}
            fieldHeight={field.height}
            showPicture={payload.showPicture}
            glowing={clueWord === star.word && !caught.includes(star.word)}
            caught={caught.includes(star.word)}
            disabled={Boolean(roundResult) || paused}
            reduceMotion={reduceMotion}
            onPress={onStarPress}
          />
        ))}
        {roundResult ? (
          <View pointerEvents="none" style={styles.resultOverlay}>
            <CartoonText size={24} color={roundResult === 'win' ? theme.colors.rewardStar : theme.colors.coral} mode="outline">
              {roundResult === 'win' ? 'Great catch!' : 'Round over'}
            </CartoonText>
          </View>
        ) : null}
        {levelUp ? (
          <View pointerEvents="none" style={styles.levelUpWrap}>
            <View style={styles.levelUpBadge}>
              <CartoonText size={18} color={theme.colors.ink} mode="outline">Level up!</CartoonText>
            </View>
          </View>
        ) : null}
      </View>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 8) }]}>
        <View style={styles.feedbackRow}>
          <LexiBubble
            pose={roundResult === 'win' ? 'cheer' : roundResult === 'fail' ? 'worried' : 'thinking'}
            size={46}
            message={hintMessage || feedback}
            textSize={11}
          />
        </View>
        <View style={styles.hintRow}>
          {hintCosts.map((hint) => {
            const used = usedHints.includes(hint.key);
            return (
              <Pressable
                key={hint.key}
                onPress={() => void useHint(hint.key)}
                disabled={used || Boolean(roundResult)}
                style={[styles.hintButton, used && styles.hintUsed]}
                accessibilityRole="button"
                accessibilityLabel={`${hint.label}, ${hint.cost} stars`}
              >
                <CartoonText size={11} color={theme.colors.ink} mode="simple" numberOfLines={1}>{hint.label}</CartoonText>
                <View style={styles.hintBadge}>
                  <CartoonText size={10} color={theme.colors.cream} mode="simple">{`${hint.cost}`}</CartoonText>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Modal visible={pauseOpen} transparent animationType="fade" onRequestClose={closePause}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <CartoonText size={22} color={theme.colors.ink} mode="outline">Paused</CartoonText>
            <GameButton label="Resume" variant="green" height={52} onPress={closePause} />
            <GameButton
              label={`Sound ${soundOn ? 'On' : 'Off'}`}
              variant="blue"
              height={52}
              onPress={() => {
                const next = soundOn ? 0 : 1;
                void saveSettings({ voice_enabled: next })
                  .then(() => setSoundOn(next === 1))
                  .catch((error) => console.error('Unable to change sound:', error));
              }}
            />
            <GameButton
              label="Quit"
              variant="red"
              height={52}
              onPress={() => { closePause(); navigation.navigate('LearningPath', { gameId: GAME_ID }); }}
            />
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { minHeight: 56, width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  pauseButton: { minWidth: 64, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 2, borderColor: theme.colors.ink, backgroundColor: theme.colors.yellow },
  exit: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 2, borderColor: theme.colors.ink, backgroundColor: theme.colors.coral },
  levelLabel: { flex: 1, minWidth: 0, textAlign: 'center' },
  counterRow: { width: '100%', alignItems: 'flex-end', minHeight: 42, justifyContent: 'center' },
  hud: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  stagePill: {
    minWidth: 66,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: theme.colors.ink,
    backgroundColor: theme.colors.panel,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timer: { width: 46, height: 46, borderRadius: 23, backgroundColor: theme.colors.cream, borderWidth: 3, borderColor: theme.colors.ink, alignItems: 'center', justifyContent: 'center' },
  bar: { flex: 1, height: 22, flexDirection: 'row', gap: 2, padding: 3, borderWidth: 2, borderColor: theme.colors.ink, borderRadius: 12, backgroundColor: theme.colors.panelInset },
  segment: { flex: 1, borderRadius: 5, backgroundColor: theme.colors.locked },
  segmentActive: { backgroundColor: theme.colors.yellow },
  passSegment: { borderLeftWidth: 3, borderLeftColor: theme.colors.ink },
  targetCard: {
    width: '100%',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 8,
    marginBottom: 6,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: theme.colors.panelRim,
    backgroundColor: theme.colors.panel,
  },
  playArea: {
    flex: 1,
    width: '100%',
    overflow: 'hidden',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'rgba(27,27,47,0.35)',
    backgroundColor: 'rgba(27,27,47,0.18)',
  },
  starWrapper: { position: 'absolute', top: 0, height: STAR_SIZE },
  star: {
    width: STAR_SIZE,
    height: STAR_SIZE,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: theme.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 4,
  },
  starGlow: { borderColor: theme.colors.rewardStar, borderWidth: 5, backgroundColor: theme.colors.cream },
  starCaught: { opacity: 0.35 },
  resultOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(27,27,47,0.28)',
  },
  levelUpWrap: {
    position: 'absolute',
    top: 10,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  levelUpBadge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: theme.colors.ink,
    backgroundColor: theme.colors.rewardStar,
  },
  footer: { width: '100%', paddingTop: 8, gap: 6 },
  feedbackRow: { width: '100%' },
  hintRow: { width: '100%', flexDirection: 'row', gap: 6 },
  hintButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: theme.colors.ink,
    backgroundColor: theme.colors.panelInset,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  hintUsed: { opacity: 0.45 },
  hintBadge: {
    position: 'absolute',
    top: -7,
    right: -5,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: theme.colors.ink,
    backgroundColor: theme.colors.closeError,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, width: '100%' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(27,27,47,0.7)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  modalCard: { width: '100%', maxWidth: 340, gap: 12, backgroundColor: theme.colors.panel, borderRadius: 22, borderWidth: 3, borderColor: theme.colors.panelRim, padding: 20 },
});
