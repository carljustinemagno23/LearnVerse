import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as NativeText,
  View,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused } from '@react-navigation/native';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { GameHUD } from '../components/GameHUD';
import { GameLayout } from '../components/GameLayout';
import { LevelCompleteBanner } from '../components/LevelCompleteBanner';
import { useTouchFeedback } from '../components/TouchFeedbackLayer';
import { SettingsModal } from '../components/SettingsModal';
import { CartoonButton } from '../components/CartoonButton';
import { CartoonText } from '../components/CartoonText';
import { Lexi } from '../components/Lexi';
import { brandAssets } from '../assets/brandAssets';
import { BrandText as Text } from '../components/BrandText';
import { theme } from '../theme';
import {
  DifficultyTier,
  MiniGameMeta,
} from '../types/game';
import {
  beginActiveGameSession,
  finishActiveGameSession,
  getOwnedHints,
  getWalletPoints,
  getPlayerGrade,
  resetGameLiveSessionOnExit,
  useHint,
} from '../db/repositories';
import { MINI_GAMES_CATALOG } from '../data/elementaryDataset';
import { getQuestions, getStageParams, Question } from '../data/content';
import { ensureProgress, ProgressRow, startLevelAttempt } from '../progression/repository';
import { formatLevelResult, recordAnswer } from '../progression/engine';
import { Stage } from '../progression/types';
import { toContentGameRound } from '../games/adapters/contentRound';
import { Choice, GameRound, MemoryCard } from '../games/types';
import { LEARNVERSE_IMAGE_ASSETS } from '../data/learnverseImageAssets';
import { speakMistakeEncouragement, speakStreakMilestone, speakTeacher, stopNarrator } from '../services/speech';
import { playCorrectSound, playStreakMilestoneSound, playWrongSound, stopActiveSoundEffects } from '../services/audio';
import { confirmDestructiveAction } from '../services/gameExitConfirmation';
import HintIcon from '../hints/HintIcon';
import { GameId, GAME_HINTS, HintId, HINT_META } from '../hints/hintConfig';

type Round = GameRound;

const TIMED_GAMES = new Set([
  'alphabet_matching',
  'vowel_consonant',
  'word_search',
  'memory_card',
  'picture_word_match',
  'missing_letter',
  'alphabet_order',
  'word_scramble',
  'guess_picture',
  'english_quiz',
]);

function getLocalImageSource(imagePath?: string) {
  const fileName = imagePath?.split(/[\\/]/).pop()?.toLowerCase();
  return fileName ? LEARNVERSE_IMAGE_ASSETS[fileName] : undefined;
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

function timerLength(gameId: string, tier: DifficultyTier): number {
  if (!TIMED_GAMES.has(gameId)) return 0;
  if (gameId === 'word_search') return tier === 'Beginner' ? 300 : tier === 'Intermediate' ? 600 : 900;
  return tier === 'Beginner' ? 30 : tier === 'Intermediate' ? 25 : 20;
}

function rewardLabel(amount: number): string {
  if (amount === 1) return '+1 point';
  return `+${amount} points! Five in a row!`;
}

interface GameScreenProps {
  navigation: any;
  route: any;
}

interface LoadErrorDialogProps {
  message: string;
  gameId: string;
  level: number;
  tier: DifficultyTier;
  onRetry: () => void;
  onBack: () => void;
}

const LoadErrorDialog: React.FC<LoadErrorDialogProps> = ({ message, gameId, level, tier, onRetry, onBack }) => {
  console.error(`[LoadError] Game: ${gameId}, Level: ${level}, Tier: ${tier}, Error: ${message}`);
  return (
    <View style={styles.errorOverlay}>
      <View style={styles.errorCard}>
        <Lexi pose="worried" size={100} />
        <CartoonText size={18} color={theme.colors.ink} mode="simple" style={styles.errorText}>
          Oops! My rocket got stuck. Let's try again.
        </CartoonText>
        <View style={styles.errorButtons}>
          <CartoonButton label="Try Again" color={theme.colors.goConfirm} height={50} textSize={18} onPress={onRetry} />
          <CartoonButton label="Back" color={theme.colors.coral} height={50} textSize={18} onPress={onBack} />
        </View>
      </View>
    </View>
  );
};

export const GameScreen: React.FC<GameScreenProps> = ({ navigation, route }) => {
  const { celebrate } = useTouchFeedback();
  const gameId = route.name as GameId;
  const isFocused = useIsFocused();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const game: MiniGameMeta = MINI_GAMES_CATALOG.find((item) => item.id === gameId) ?? MINI_GAMES_CATALOG[0];
  const [loading, setLoading] = useState(true);
  const [wallet, setWallet] = useState(0);
  const [tier, setTier] = useState<DifficultyTier>('Beginner');
  const [winStreak, setWinStreak] = useState(0);
  const [rewardAmount, setRewardAmount] = useState<number | null>(null);
  const [roundIndex, setRoundIndex] = useState(0);
  const [round, setRound] = useState<Round>({ prompt: '', answer: '', mode: 'choice', choices: [] });
  const [level, setLevel] = useState(1);
  const [difficultyStage, setDifficultyStage] = useState<Stage>('Easy');
  const [resultTitle, setResultTitle] = useState('TRY AGAIN');
  const [selected, setSelected] = useState<Choice[]>([]);
  const [selectedPictureId, setSelectedPictureId] = useState<string | null>(null);
  const [matchedPictureIds, setMatchedPictureIds] = useState<string[]>([]);
  const [matchedCards, setMatchedCards] = useState<string[]>([]);
  const [foundSearchWords, setFoundSearchWords] = useState<string[]>([]);
  const [flippedCards, setFlippedCards] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [lexiCurious, setLexiCurious] = useState(false);
  const [lexiProud, setLexiProud] = useState(false);
  const [dialog, setDialog] = useState<string | null>(null);
  const [gameComplete, setGameComplete] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [isPeeking, setIsPeeking] = useState(false);
  const [previewCountdown, setPreviewCountdown] = useState<number | null>(null);
  const [previewReplayUsed, setPreviewReplayUsed] = useState(false);
  const [ownedHints, setOwnedHints] = useState<Partial<Record<HintId, number>>>({});
  const [usedHints, setUsedHints] = useState<HintId[]>([]);
  const [hiddenChoices, setHiddenChoices] = useState<string[]>([]);
  const [highlightedChoices, setHighlightedChoices] = useState<string[]>([]);
  const [highlightedPairId, setHighlightedPairId] = useState<string | null>(null);
  const [hintMessage, setHintMessage] = useState('');
  const [hintMessageId, setHintMessageId] = useState<HintId | null>(null);
  const [revealedMissingLetter, setRevealedMissingLetter] = useState<string | null>(null);
  const [revealedOrderLetter, setRevealedOrderLetter] = useState<string | null>(null);
  const [vowelFeedback, setVowelFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [contentLoaded, setContentLoaded] = useState(false);

  const vowelLetterScale = useRef(new Animated.Value(0.7)).current;
  const vowelCardShake = useRef(new Animated.Value(0)).current;
  const timerRef = useRef(0);
  const timerEndRef = useRef<number | null>(null);
  const lastSpokenWordRef = useRef<string | null>(null);
  const remainingMsRef = useRef(0);
  const resetGuard = useRef(false);
  const answerBusy = useRef(false);
  const hintBusy = useRef(false);
  const timerExpired = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const freezeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const memoryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const memoryPreviewIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const memoryReplayUsedRef = useRef(false);
  const rewardTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrongAnswerRef = useRef<(fromTimer?: boolean) => void>(() => {});
  const timerResetKey = useRef(0);
  const mountedRef = useRef(false);
  const progressRef = useRef<ProgressRow | null>(null);
  const questionPoolRef = useRef<Question[]>([]);
  const questionDeckRef = useRef<Question[]>([]);
  const questionPoolKeyRef = useRef('');
  const lastQuestionIdRef = useRef<string | null>(null);
  const timerDurationRef = useRef(0);

  const availableHints = useMemo(() => GAME_HINTS[gameId], [gameId]);
  const gridTileSize = Math.min(44, Math.max(26, (windowWidth - 48) / (round.gridColumns ?? 5)));
  const memoryCardHeight = Math.min(72, Math.max(60, windowHeight * 0.095));
  const hasTimer = timerLength(gameId, tier) > 0;

  const applyProgressSnapshot = useCallback((saved: ProgressRow) => {
    progressRef.current = saved;
    setTier(saved.tier);
    setLevel(saved.level);
    setDifficultyStage(saved.stage);
    setWinStreak(saved.consecutiveCorrect);
  }, []);

  const loadQuestionForProgress = useCallback(async (saved: ProgressRow) => {
    const grade = await getPlayerGrade();
    const key = `${grade}:${gameId}:${saved.tier}:${saved.level}:${saved.stage}`;
    if (questionPoolKeyRef.current !== key) {
      questionPoolKeyRef.current = key;
      questionPoolRef.current = await getQuestions(gameId, grade, saved.tier, saved.level, saved.stage);
      questionDeckRef.current = [];
      lastQuestionIdRef.current = null;
    }
    if (questionDeckRef.current.length === 0) {
      questionDeckRef.current = shuffle(questionPoolRef.current);
    }

    let nextQuestion: Question | undefined;
    let nextRound: GameRound | null = null;
    while (questionDeckRef.current.length > 0 && !nextRound) {
      const index = questionDeckRef.current.findIndex((item) => item.id !== lastQuestionIdRef.current);
      const questionIndex = index >= 0 ? index : questionDeckRef.current.length - 1;
      const [candidate] = questionDeckRef.current.splice(questionIndex, 1);
      const mapped = toContentGameRound(gameId, candidate, saved.tier);
      if (mapped) {
        nextQuestion = candidate;
        nextRound = mapped;
      } else {
        console.warn(`[content] Skipping unsupported ${gameId} question ${candidate.id}.`);
      }
    }

    if (!nextRound || !nextQuestion) {
      throw new Error(`No usable questions for Grade ${grade}, ${gameId}, ${saved.tier}, level ${saved.level}, ${saved.stage}.`);
    }

    const stageParams = await getStageParams(gameId, saved.stage);
    const duration = TIMED_GAMES.has(gameId) ? stageParams.timer_seconds : 0;
    timerDurationRef.current = duration;
    timerRef.current = duration;
    timerEndRef.current = null;
    remainingMsRef.current = duration * 1000;
    timerExpired.current = false;
    setSecondsLeft(duration);
    timerResetKey.current += 1;

    lastQuestionIdRef.current = nextQuestion.id;
    applyProgressSnapshot(saved);
    setRoundIndex((value) => value + 1);
    setRound(nextRound);
    setSelected([]);
    setSelectedPictureId(null);
    setMatchedPictureIds([]);
    setMatchedCards([]);
    setFoundSearchWords([]);
    setFlippedCards([]);
    setPreviewCountdown(null);
    setPreviewReplayUsed(false);
    memoryReplayUsedRef.current = false;
    setIsPeeking(false);
    setHiddenChoices([]);
    setHighlightedChoices([]);
    setHighlightedPairId(null);
    setHintMessage('');
    setHintMessageId(null);
    setRevealedMissingLetter(null);
    setRevealedOrderLetter(null);
    setUsedHints([]);
    setVowelFeedback(null);
    setFeedback(null);
    lastSpokenWordRef.current = null;
    setContentLoaded(true);
  }, [applyProgressSnapshot, gameId]);

  const loadLatestProgressAndQuestion = useCallback(async () => {
    const saved = await ensureProgress(gameId);
    if (mountedRef.current) await loadQuestionForProgress(saved);
  }, [gameId, loadQuestionForProgress]);

  const handleLoadError = useCallback((error: Error) => {
    console.error(`Unable to load ${gameId} game data:`, error);
    const errorMsg = error.message;
    setLoadError(`Failed to load game content: ${errorMsg}`);
    setLoading(false);
  }, [gameId]);

  useEffect(() => {
    if (gameId !== 'vowel_consonant') return;
    setVowelFeedback(null);
    vowelLetterScale.setValue(0.7);
    Animated.spring(vowelLetterScale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 15,
      bounciness: 12,
    }).start();
  }, [gameId, round.displayLetter, roundIndex, vowelLetterScale]);

  useEffect(() => {
    let active = true;
    mountedRef.current = true;
    const load = async () => {
      try {
        await beginActiveGameSession(gameId);
        const [savedProgress, hints, points] = await Promise.all([
          startLevelAttempt(gameId),
          getOwnedHints(),
          getWalletPoints(),
        ]);
        if (!active) return;
        setWallet(points);
        applyProgressSnapshot(savedProgress);
        setOwnedHints(hints);
        await loadQuestionForProgress(savedProgress);
      } catch (error) {
        if (active) handleLoadError(error as Error);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
      mountedRef.current = false;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (freezeTimeoutRef.current) clearTimeout(freezeTimeoutRef.current);
      if (memoryTimeoutRef.current) clearTimeout(memoryTimeoutRef.current);
      if (memoryPreviewIntervalRef.current) clearInterval(memoryPreviewIntervalRef.current);
      const previousRewardTimeout = rewardTimeoutRef.current;
      if (previousRewardTimeout) clearTimeout(previousRewardTimeout);
      void stopActiveSoundEffects();
    };
  }, [applyProgressSnapshot, gameId, loadQuestionForProgress, handleLoadError]);

  useEffect(() => {
    setLexiCurious(false);
    if (!isFocused || loading || isPaused || feedback || dialog || gameComplete) return undefined;
    const timer = setTimeout(() => setLexiCurious(true), 8000);
    return () => clearTimeout(timer);
  }, [dialog, feedback, gameComplete, isFocused, isPaused, loading, roundIndex, round.questionId]);

  useEffect(() => {
    if (isPaused || !isFocused) void stopNarrator();
    return () => { void stopNarrator(); };
  }, [isFocused, isPaused]);

  useEffect(() => {
    if (!isFocused) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (dialog && resultTitle !== 'TRY AGAIN') {
        void returnToLevelMap();
        return true;
      }
      if (!isPaused && !gameComplete) setIsPaused(true);
      return true;
    });
    return () => subscription.remove();
  }, [dialog, gameComplete, isFocused, isPaused, resultTitle]);

  const beginMemoryPreview = useCallback((cards: MemoryCard[] = round.cards ?? []) => {
    if (memoryPreviewIntervalRef.current) clearInterval(memoryPreviewIntervalRef.current);
    setFlippedCards(cards.map((card) => card.id));
    const previewSeconds = round.previewSeconds ?? 5;
    setPreviewCountdown(previewSeconds);
    setIsPeeking(true);
    let remaining = previewSeconds;
    memoryPreviewIntervalRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (memoryPreviewIntervalRef.current) clearInterval(memoryPreviewIntervalRef.current);
        memoryPreviewIntervalRef.current = null;
        setFlippedCards([]);
        setPreviewCountdown(null);
        setIsPeeking(false);
      } else {
        setPreviewCountdown(remaining);
      }
    }, 1000);
  }, [round.cards, round.previewSeconds]);

  useEffect(() => {
    if (gameId !== 'memory_card' || loading || gameComplete || !round.cards?.length || !contentLoaded) return;
    beginMemoryPreview(round.cards);
  }, [beginMemoryPreview, gameComplete, gameId, loading, round.cards, contentLoaded]);

  const startNextRound = (_newTier = tier, _nextIndex = roundIndex + 1) => {
    if (memoryTimeoutRef.current) {
      clearTimeout(memoryTimeoutRef.current);
      memoryTimeoutRef.current = null;
    }
    if (memoryPreviewIntervalRef.current) {
      clearInterval(memoryPreviewIntervalRef.current);
      memoryPreviewIntervalRef.current = null;
    }
    setSelected([]);
    setSelectedPictureId(null);
    setMatchedPictureIds([]);
    setMatchedCards([]);
    setFoundSearchWords([]);
    setFlippedCards([]);
    setPreviewCountdown(null);
    setPreviewReplayUsed(false);
    memoryReplayUsedRef.current = false;
    setIsPeeking(false);
    setHiddenChoices([]);
    setHighlightedChoices([]);
    setHighlightedPairId(null);
    setHintMessage('');
    setHintMessageId(null);
    setRevealedMissingLetter(null);
    setRevealedOrderLetter(null);
    setUsedHints([]);
    setVowelFeedback(null);
    setContentLoaded(false);
    return loadLatestProgressAndQuestion().catch((error) => {
      console.error(`Unable to load the next ${gameId} question:`, error);
      if (mountedRef.current) setDialog('There are no questions for this level yet. Your saved progress is safe.');
    });
  };

  const handleWrong = async (fromTimer = false, preserveMemoryCards = false) => {
    if (answerBusy.current || gameComplete || dialog) return;
    setLexiProud(false);
    if (fromTimer && timerExpired.current) return;
    answerBusy.current = true;
    if (fromTimer) timerExpired.current = true;
    void playWrongSound();
    if (gameId === 'vowel_consonant') setVowelFeedback('wrong');
    setFeedback(fromTimer ? "Time's up! Let's try another question." : 'Not quite. Let\'s try another question!');
    void speakMistakeEncouragement();
    setSelected([]);
    setSelectedPictureId(null);
    if (!preserveMemoryCards) setFlippedCards([]);

    try {
      const saved = progressRef.current ?? await ensureProgress(gameId);
      const result = await recordAnswer({
        game: gameId,
        stage: saved.stage,
        questionId: round.questionId ?? `${gameId}:unknown:${roundIndex}`,
        isCorrect: false,
      });
      const updated = await ensureProgress(gameId);
      if (!mountedRef.current) return;
      applyProgressSnapshot(updated);
      if (result.levelCompleted) {
        setResultTitle(result.unlockedTier ? 'Tier unlocked!' : 'Level complete!');
        setDialog(result.unlockedTier
          ? `${result.unlockedTier} is ready. Keep learning at your own pace! ${formatLevelResult(result.mastery, result.pointsAwarded)}`
          : `Level ${saved.level} is complete. The next level is ready! ${formatLevelResult(result.mastery, result.pointsAwarded)}`);
        return;
      }
      if (result.outcome.reshuffle) setFeedback('Let\'s practice this skill with another question.');
      timeoutRef.current = setTimeout(() => {
        if (!mountedRef.current) return;
        setFeedback(null);
        setVowelFeedback(null);
        void startNextRound().finally(() => { answerBusy.current = false; });
      }, fromTimer ? 500 : 1000);
    } catch (error) {
      console.error(`Unable to save ${gameId} mistake:`, error);
      if (mountedRef.current) setDialog('Your progress could not be saved. Please try again.');
      answerBusy.current = false;
    }
  }; wrongAnswerRef.current = (fromTimer = false) => { void handleWrong(fromTimer); };

  const handleCorrect = async () => {
    if (answerBusy.current || gameComplete || dialog) return;
    setLexiProud(false);
    answerBusy.current = true;
    void playCorrectSound();
    if (gameId === 'vowel_consonant') setVowelFeedback('correct');
    setFeedback('Great job!');
    void speakTeacher(round.clue || 'Great job! That is correct!');

    try {
      const saved = progressRef.current ?? await ensureProgress(gameId);
      const result = await recordAnswer({
        game: gameId,
        stage: saved.stage,
        questionId: round.questionId ?? `${gameId}:unknown:${roundIndex}`,
        isCorrect: true,
      });
      if (result.outcome.stageThresholdReached) setLexiProud(true);
      celebrate();
      const [points, updated] = await Promise.all([
        getWalletPoints(),
        ensureProgress(gameId),
      ]);
      if (!mountedRef.current) return;
      setWallet(points);
      applyProgressSnapshot(updated);
      setRewardAmount(result.pointsAwarded);
      const previousRewardTimeout = rewardTimeoutRef.current;
      if (previousRewardTimeout) clearTimeout(previousRewardTimeout);
      rewardTimeoutRef.current = setTimeout(() => setRewardAmount(null), 1100);
      if (result.pointsAwarded === 3) {
        void playStreakMilestoneSound();
        void speakStreakMilestone();
      }

      if (result.gameCompleted) {
        await finishActiveGameSession(gameId);
        if (!mountedRef.current) return;
        setGameComplete(true);
        setDialog(formatLevelResult(result.mastery, result.pointsAwarded));
        setFeedback(null);
        answerBusy.current = false;
        void speakTeacher('Congratulations! You completed every level in this game!');
        return;
      }
      if (result.levelCompleted) {
        setResultTitle(result.unlockedTier ? 'Tier unlocked!' : 'Level complete!');
        setDialog(result.unlockedTier
          ? `${result.unlockedTier} is ready. Keep learning at your own pace! ${formatLevelResult(result.mastery, result.pointsAwarded)}`
          : `Level ${saved.level} is complete. The next level is ready! ${formatLevelResult(result.mastery, result.pointsAwarded)}`);
        answerBusy.current = false;
        return;
      }
      timeoutRef.current = setTimeout(() => {
        if (!mountedRef.current) return;
        setFeedback(null);
        void startNextRound().finally(() => { answerBusy.current = false; });
      }, result.pointsAwarded >= 6 ? 1200 : 650);
    } catch (error) {
      console.error(`Unable to save ${gameId} answer:`, error);
      if (mountedRef.current) setDialog('Your answer could not be saved. Please go back and try again.');
      answerBusy.current = false;
    }
  };
  useEffect(() => {
    if ((gameId !== 'spell_word' && gameId !== 'guess_picture') || loading || gameComplete || dialog || !round.answer) return;
    if (lastSpokenWordRef.current === round.answer) return;
    lastSpokenWordRef.current = round.answer;
    void speakTeacher(round.answer);
  }, [dialog, gameComplete, gameId, loading, round.answer]);

  useEffect(() => {
    if (!timerLength(gameId, tier)) return undefined;
    if (loading || gameComplete || isPeeking || isPaused || !isFocused || !contentLoaded) {
      if (timerEndRef.current !== null) {
        remainingMsRef.current = Math.max(0, timerEndRef.current - Date.now());
        timerEndRef.current = null;
        timerRef.current = Math.ceil(remainingMsRef.current / 1000);
        setSecondsLeft(timerRef.current);
      }
      return undefined;
    }

    if (timerEndRef.current === null) {
      timerEndRef.current = Date.now() + remainingMsRef.current;
    }
    const interval = setInterval(() => {
      if (timerEndRef.current === null) return;
      const remaining = timerEndRef.current - Date.now();
      if (remaining <= 0) {
        remainingMsRef.current = 0;
        timerEndRef.current = null;
        timerRef.current = 0;
        setSecondsLeft(0);
        clearInterval(interval);
        wrongAnswerRef.current(true);
      } else {
        remainingMsRef.current = remaining;
        timerRef.current = Math.ceil(remaining / 1000);
        setSecondsLeft(timerRef.current);
      }
    }, 250);
    return () => {
      clearInterval(interval);
      if (timerEndRef.current !== null) {
        remainingMsRef.current = Math.max(0, timerEndRef.current - Date.now());
        timerEndRef.current = null;
        timerRef.current = Math.ceil(remainingMsRef.current / 1000);
      }
    };
  }, [gameComplete, gameId, isFocused, isPeeking, isPaused, loading, tier, timerResetKey.current, contentLoaded]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (event: any) => {
      if (resetGuard.current) return;
      event.preventDefault();
      resetGuard.current = true;
      void resetGameLiveSessionOnExit(gameId).then(() => {
        navigation.dispatch(event.data.action);
      }).catch((error) => {
        resetGuard.current = false;
        console.error(`Unable to reset ${gameId} session on exit:`, error);
        setDialog('We could not save your game progress before leaving.');
      });
    });
    return unsubscribe;
  }, [gameId, navigation]);

  const exitGame = async () => {
    if (resetGuard.current) return;
    resetGuard.current = true;
    try {
      await resetGameLiveSessionOnExit(gameId);
      navigation.popTo('GameSelect');
    } catch (error) {
      resetGuard.current = false;
      console.error(`Unable to reset ${gameId} session:`, error);
      setDialog('We could not save your game progress before leaving.');
    }
  };

  const confirmLeave = (destination: 'Home' | 'GameSelect') => {
    confirmDestructiveAction(
      'Leave game?',
      'Your saved answers will stay. This unfinished question will be skipped.',
      'Leave',
      () => {
        if (destination === 'Home') {
          void (async () => {
            if (resetGuard.current) return;
            resetGuard.current = true;
            try {
              await resetGameLiveSessionOnExit(gameId);
              navigation.popTo('Home');
            } catch (error) {
              resetGuard.current = false;
              console.error(`Unable to reset ${gameId} session:`, error);
              setDialog('We could not save your game progress before leaving.');
            }
          })();
        } else {
          void exitGame();
        }
      },
      'Stay'
    );
  };

  const returnToLevelMap = async () => {
    if (resetGuard.current) return;
    resetGuard.current = true;
    try {
      await finishActiveGameSession(gameId);
      navigation.popTo('LearningPath');
    } catch (error) {
      resetGuard.current = false;
      console.error(`Unable to close ${gameId} session:`, error);
      setDialog('We could not save your progress before leaving.');
    }
  };

  const answerChoice = (choice: Choice) => {
    if (round.mode === 'memory' || feedback || dialog || gameComplete || answerBusy.current) return;
    if (gameId === 'picture_word_match' && round.mode === 'picture_match') {
      if (!selectedPictureId) return;
      const picture = round.picturePairs?.find((item) => item.id === selectedPictureId);
      if (!picture) return;
      setSelectedPictureId(null);
      if (picture.word !== choice.value) {
        void handleWrong(false);
        return;
      }

      const nextMatched = [...matchedPictureIds, picture.id];
      setMatchedPictureIds(nextMatched);
      if (nextMatched.length === round.picturePairs?.length) void handleCorrect();
      return;
    }
    if (gameId === 'alphabet_matching') {
      if (selected.length === 0 && choice.value === round.targetLetter) {
        setSelected([choice]);
        return;
      }
      if (selected.length === 1 && choice.value === round.answer) {
        void handleCorrect();
      } else {
        void handleWrong(false);
      }
      return;
    }
    if (round.mode === 'choice') {
      if (choice.value === round.answer) void handleCorrect();
      else void handleWrong(false);
      return;
    }

    if (gameId === 'word_search') {
      const currentIndex = Number(choice.id.slice('grid-'.length));
      const alreadySelected = selected.some((item) => item.id === choice.id);
      if (alreadySelected) return;

      const nextSelected = [...selected, choice];
      if (nextSelected.length > 1) {
        const columns = round.gridColumns ?? 1;
        const previousIndex = Number(selected[selected.length - 1].id.slice('grid-'.length));
        const previousRow = Math.floor(previousIndex / columns);
        const previousColumn = previousIndex % columns;
        const currentRow = Math.floor(currentIndex / columns);
        const currentColumn = currentIndex % columns;
        const rowStep = currentRow - previousRow;
        const columnStep = currentColumn - previousColumn;
        const firstStep = nextSelected.length === 2 ? [rowStep, columnStep] : (() => {
          const firstIndex = Number(nextSelected[1].id.slice('grid-'.length));
          const startIndex = Number(nextSelected[0].id.slice('grid-'.length));
          return [Math.floor(firstIndex / columns) - Math.floor(startIndex / columns), (firstIndex % columns) - (startIndex % columns)];
        })();
        const isNeighbor = Math.abs(rowStep) <= 1 && Math.abs(columnStep) <= 1 && (rowStep !== 0 || columnStep !== 0);
        if (!isNeighbor || rowStep !== firstStep[0] || columnStep !== firstStep[1]) {
          setSelected([choice]);
          setHintMessage('Choose neighboring letters in a straight line.');
          return;
        }
      }

      setHintMessage('');
      setSelected(nextSelected);
      const selectedWord = nextSelected.map((item) => item.value).join('');
      const remainingWords = (round.wordSearchWords ?? [round.answer]).filter((word) => !foundSearchWords.includes(word));
      const matchedWord = remainingWords.find((word) =>
        selectedWord === word || selectedWord === word.split('').reverse().join('')
      );
      if (matchedWord) {
        const nextFound = [...foundSearchWords, matchedWord];
        setFoundSearchWords(nextFound);
        setSelected([]);
        if (nextFound.length === (round.wordSearchWords?.length ?? 1)) void handleCorrect();
        else setHintMessage(`${matchedWord} found!`);
      } else {
        const canContinue = remainingWords.some((word) =>
          word.startsWith(selectedWord) || word.split('').reverse().join('').startsWith(selectedWord)
        );
        if (!canContinue) void handleWrong(false);
      }
      return;
    }

    const nextSelected = [...selected, choice];
    setSelected(nextSelected);
    const requiredLength = round.mode === 'sequence'
      ? (gameId === 'sentence_builder' ? round.choices.length : round.answer.length)
      : round.answer.length;
    if (nextSelected.length >= requiredLength) {
      const answer = gameId === 'sentence_builder'
        ? nextSelected.map((item) => item.value).join('|')
        : nextSelected.map((item) => item.value).join('');
      const matches = answer === round.answer;
      if (matches) void handleCorrect();
      else void handleWrong(false);
    }
  };

  const selectMatchPicture = (pictureId: string) => {
    if (feedback || dialog || gameComplete || isPaused || answerBusy.current || matchedPictureIds.includes(pictureId)) return;
    setSelectedPictureId((current) => current === pictureId ? null : pictureId);
  };

  const flipMemoryCard = (card: MemoryCard) => {
    if (feedback || dialog || gameComplete || isPaused || isPeeking || answerBusy.current || matchedCards.includes(card.id) || flippedCards.includes(card.id) || flippedCards.length >= 2) return;
    const first = round.cards?.find((item) => item.id === flippedCards[0]);
    const nextFlipped = [...flippedCards, card.id];
    setFlippedCards(nextFlipped);
    if (!first) return;
    if (first.pairId === card.pairId) {
      const nextMatched = [...matchedCards, first.id, card.id];
      setMatchedCards(nextMatched);
      setFlippedCards([]);
      if (nextMatched.length === round.cards?.length) void handleCorrect();
    } else {
      void handleWrong(false, true);
      memoryTimeoutRef.current = setTimeout(() => {
        setFlippedCards([]);
        memoryTimeoutRef.current = null;
      }, 1500);
    }
  };

  const activateHint = async (hintId: HintId) => {
    if (
      !availableHints.includes(hintId) ||
      usedHints.includes(hintId) ||
      hintBusy.current ||
      answerBusy.current ||
      feedback ||
      dialog ||
      gameComplete ||
      isPaused ||
      (gameId === 'memory_card' && (previewCountdown !== null || flippedCards.length >= 2 || answerBusy.current))
    ) return;

    hintBusy.current = true;
    try {
      const spent = await useHint(hintId);
      if (!mountedRef.current) return;
      if (!spent) {
        setOwnedHints(await getOwnedHints());
        setHintMessage('Inventory changed. Please try again.');
        setHintMessageId(hintId);
        return;
      }

      setOwnedHints((current) => ({ ...current, [hintId]: Math.max(0, (current[hintId] ?? 0) - 1) }));
      setUsedHints((current) => [...current, hintId]);
      setHintMessage('');
      setHintMessageId(null);
      setHighlightedChoices([]);
      setHighlightedPairId(null);

      const answerTokens = gameId === 'sentence_builder' ? round.answer.split('|') : round.answer.split('');
      const fillSequenceTo = (targetCount: number) => {
        const validPrefix = selected.every((item, index) => item.value === answerTokens[index]);
        const nextSelected = validPrefix ? [...selected] : [];
        const target = Math.min(answerTokens.length - 1, Math.max(nextSelected.length, targetCount));
        while (nextSelected.length < target) {
          const token = answerTokens[nextSelected.length];
          const choice = round.choices.find((item) =>
            item.value === token && !nextSelected.some((existing) => existing.id === item.id)
          );
          if (!choice) break;
          nextSelected.push(choice);
        }
        setSelected(nextSelected);
        const nextToken = answerTokens[nextSelected.length];
        const nextChoice = nextToken && round.choices.find((item) =>
          item.value === nextToken && !nextSelected.some((existing) => existing.id === item.id)
        );
        setHighlightedChoices(nextChoice ? [nextChoice.id] : []);
      };

      switch (hintId) {
        case 'extra_time': {
          const maxSeconds = timerDurationRef.current;
          const currentRemaining = timerEndRef.current === null
            ? remainingMsRef.current
            : Math.max(0, timerEndRef.current - Date.now());
          const addedMs = Math.min(maxSeconds * 1000, currentRemaining + 10000);
          remainingMsRef.current = addedMs;
          timerRef.current = Math.ceil(addedMs / 1000);
          timerEndRef.current = Date.now() + addedMs;
          setSecondsLeft(timerRef.current);
          break;
        }
        case 'first_letter':
          if (gameId === 'word_search') {
            const target = round.wordSearchWords?.find((word) => !foundSearchWords.includes(word));
            const path = target ? round.wordSearchPaths?.[target] ?? [] : [];
            if (path.length > 0) setHighlightedChoices([`grid-${path[0]}`]);
          } else {
            fillSequenceTo(1);
          }
          break;
        case 'extra_letter': {
          const validPrefix = selected.every((item, index) => item.value === answerTokens[index]);
          fillSequenceTo((validPrefix ? selected.length : 0) + 1);
          break;
        }
        case 'highlight':
          if (gameId === 'alphabet_matching') {
            const pairIds = round.choices.filter((item) =>
              item.value === round.targetLetter || item.value === round.answer
            ).map((item) => item.id);
            setHighlightedChoices(pairIds);
          } else if (gameId === 'picture_word_match') {
            const pair = round.picturePairs?.find((item) => !matchedPictureIds.includes(item.id));
            if (pair) {
              setHighlightedPairId(pair.id);
              const wordChoice = round.choices.find((item) => item.value === pair.word);
              setHighlightedChoices(wordChoice ? [wordChoice.id] : []);
            }
          } else if (gameId === 'word_search') {
            const target = round.wordSearchWords?.find((word) => !foundSearchWords.includes(word));
            const path = target ? round.wordSearchPaths?.[target] ?? [] : [];
            if (path.length > 0) {
              setHighlightedChoices([`grid-${path[0]}`, `grid-${path[path.length - 1]}`]);
            }
          } else if (gameId === 'sentence_builder') {
            const wrongPlaced = selected.find((item, index) => item.value !== answerTokens[index]);
            const nextToken = answerTokens[selected.length];
            const wrongChoice = wrongPlaced ?? round.choices.find((item) =>
              item.value !== nextToken && !selected.some((existing) => existing.id === item.id)
            );
            if (wrongChoice) setHighlightedChoices([wrongChoice.id]);
          } else if (gameId === 'alphabet_order') {
            const wrongChoice = round.choices.find((item) => item.value !== round.answer);
            if (wrongChoice) setHighlightedChoices([wrongChoice.id]);
          } else if (gameId === 'word_scramble') {
            const lastLetter = round.answer[round.answer.length - 1];
            const lastChoice = round.choices.find((item) =>
              item.value === lastLetter && !selected.some((existing) => existing.id === item.id)
            );
            if (lastChoice) setHighlightedChoices([lastChoice.id]);
          }
          break;
        case 'peek':
          setFlippedCards(round.cards?.map((card) => card.id) ?? []);
          setIsPeeking(true);
          if (memoryTimeoutRef.current) clearTimeout(memoryTimeoutRef.current);
          memoryTimeoutRef.current = setTimeout(() => {
            setFlippedCards([]);
            setIsPeeking(false);
            memoryTimeoutRef.current = null;
          }, 2000);
          break;
        case 'remove_wrong':
        case 'remove_two': {
          const incorrect = shuffle(round.choices.filter((choice) => choice.value !== round.answer));
          const count = hintId === 'remove_two' ? 2 : 1;
          setHiddenChoices((current) => [...current, ...incorrect.slice(0, count).map((item) => item.id)]);
          break;
        }
        case 'reveal_one':
          if (gameId === 'alphabet_matching') {
            const capital = round.choices.find((item) => item.value === round.targetLetter);
            const smallLetter = round.choices.find((item) => item.value === round.answer);
            if (capital) setSelected([capital]);
            if (smallLetter) setHighlightedChoices([smallLetter.id]);
          } else if (gameId === 'picture_word_match') {
            const remaining = round.picturePairs?.filter((item) => !matchedPictureIds.includes(item.id)) ?? [];
            const pair = remaining[0];
            if (pair) {
              if (remaining.length > 1) {
                setMatchedPictureIds((current) => [...current, pair.id]);
              } else {
                setHighlightedPairId(pair.id);
                const wordChoice = round.choices.find((item) => item.value === pair.word);
                setHighlightedChoices(wordChoice ? [wordChoice.id] : []);
              }
            }
          } else if (gameId === 'word_search') {
            const remaining = round.wordSearchWords?.filter((word) => !foundSearchWords.includes(word)) ?? [];
            const target = remaining[0];
            const path = target ? round.wordSearchPaths?.[target] ?? [] : [];
            if (path.length > 0) {
              setHighlightedChoices(path.map((cell) => `grid-${cell}`));
              if (target && remaining.length > 1) {
                setFoundSearchWords((current) => [...current, target]);
                setSelected([]);
              }
            }
          } else if (gameId === 'missing_letter' || gameId === 'alphabet_order') {
            const correct = round.choices.find((choice) => choice.value === round.answer);
            if (correct) setHighlightedChoices([correct.id]);
            if (gameId === 'missing_letter') setRevealedMissingLetter(round.answer);
            if (gameId === 'alphabet_order') setRevealedOrderLetter(round.answer);
          } else if (gameId === 'memory_card') {
            const remaining = round.cards?.filter((card) => !matchedCards.includes(card.id)) ?? [];
            const pair = remaining[0];
            const pairCards = pair ? remaining.filter((card) => card.pairId === pair.pairId) : [];
            if (pair && pairCards.length === 2) {
              if (remaining.length > 2) {
                setMatchedCards((current) => [...current, ...pairCards.map((card) => card.id)]);
              } else {
                if (memoryTimeoutRef.current) clearTimeout(memoryTimeoutRef.current);
                setFlippedCards(pairCards.map((card) => card.id));
                memoryTimeoutRef.current = setTimeout(() => {
                  setFlippedCards([]);
                  memoryTimeoutRef.current = null;
                }, 2000);
              }
            }
          }
          break;
        case 'reveal_half':
          fillSequenceTo(Math.ceil(answerTokens.length / 2));
          break;
        case 'swap_question': {
          startNextRound();
          break;
        }
      }
    } catch (error) {
      console.error(`Unable to use ${hintId} hint:`, error);
      if (mountedRef.current) {
        setHintMessage('This action could not be applied. Please try again.');
        setHintMessageId(hintId);
      }
    } finally {
      hintBusy.current = false;
    }
  };

  const closeDifficultyDialog = () => {
    setDialog(null);
    setFeedback(null);
    startNextRound(tier);
  };

  if (loading) {
    return (
      <ScreenContainer>
        <ActivityIndicator size="large" color={theme.colors.rewardStar} />
      </ScreenContainer>
    );
  }

  if (loadError) {
    return (
      <ScreenContainer>
        <LoadErrorDialog
          message={loadError}
          gameId={gameId}
          level={level}
          tier={tier}
          onRetry={() => {
            setLoadError(null);
            setLoading(true);
            setContentLoaded(false);
            loadLatestProgressAndQuestion();
          }}
          onBack={() => navigation.popTo('LearningPath')}
        />
      </ScreenContainer>
    );
  }

  const hidden = new Set(hiddenChoices);

  return (
    <ScreenContainer>
      <GameLayout
        hud={(
          <GameHUD
            tier={`${tier} · L${level} · ${difficultyStage}`}
            points={wallet}
            winStreak={winStreak}
            secondsLeft={secondsLeft}
            hasTimer={hasTimer}
            totalSeconds={timerLength(gameId, tier)}
            onPause={() => setIsPaused(true)}
          />
        )}
        hints={availableHints.length > 0 ? (
          <View style={styles.hintPanel}>
            {availableHints.map((hintId) => {
              const quantity = ownedHints[hintId] ?? 0;
              const used = usedHints.includes(hintId);
              const disabled = quantity === 0 || used;
              return (
                <Pressable
                  key={hintId}
                  style={styles.hintButton}
                  onPress={() => void activateHint(hintId)}
                  disabled={disabled || isPaused || gameComplete || rewardAmount !== null || Boolean(feedback) || Boolean(dialog)}
                  accessibilityRole="button"
                  accessibilityLabel={`${HINT_META[hintId].label}, ${quantity} owned${used ? ', used this round' : ''}`}
                >
                  <View style={disabled ? styles.hintIconDisabled : undefined}>
                    <HintIcon id={hintId} size={72} />
                  </View>
                  <View style={styles.hintCountBadge}><Text style={styles.hintCount}>{quantity}</Text></View>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      >
        <ScrollView
          style={styles.fieldScroll}
          contentContainerStyle={styles.fieldContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <CartoonText size={12} color={theme.colors.cream} mode="simple" accessibilityLabel={`Question ${roundIndex} this visit`}>
            {`Question ${roundIndex}`}
          </CartoonText>
          {gameId !== 'vowel_consonant' ? (
            <View style={styles.gameTitleRow}>
              <CartoonText size={17} color={theme.colors.cream} mode="outline">{game.title}</CartoonText>
              <Lexi pose="thinking" emotion={gameComplete || (Boolean(dialog) && resultTitle !== 'TRY AGAIN') ? 'cheer' : usedHints.length > 0 ? 'wink' : lexiCurious ? 'curious' : secondsLeft > 0 && secondsLeft <= 10 ? 'worried' : lexiProud || winStreak >= 4 ? 'proud' : feedback ? (feedback.startsWith('Great') ? 'happy' : 'encouraging') : 'thinking'} size={44} />
            </View>
          ) : null}
          {gameId === 'picture_word_match' && round.mode === 'picture_match' ? (
            <View style={styles.pictureMatchField}>
              <CartoonText size={16} color={theme.colors.cream} mode="outline">{round.prompt}</CartoonText>
              <View style={styles.matchColumns}>
                <View style={styles.matchColumn}>
                  <CartoonText size={13} color={theme.colors.yellow} mode="simple">Pictures</CartoonText>
                  {round.picturePairs?.map((picture, index) => {
                    const matched = matchedPictureIds.includes(picture.id);
                    const selectedPicture = selectedPictureId === picture.id;
                    return (
                      <Pressable
                        key={picture.id}
                        style={[
                          styles.matchTile,
                          styles.pictureMatchTile,
                          selectedPicture && styles.matchSelected,
                          matched && styles.matchMatched,
                          highlightedPairId === picture.id && styles.hintHighlighted,
                        ]}
                        onPress={() => selectMatchPicture(picture.id)}
                        disabled={matched || Boolean(feedback) || Boolean(dialog) || isPaused || gameComplete}
                        accessibilityRole="button"
                        accessibilityLabel={`Picture ${index + 1}${matched ? ', matched' : ''}`}
                      >
                        {getLocalImageSource(picture.image) ? (
                          <Image source={getLocalImageSource(picture.image)} style={styles.matchImage} resizeMode="contain" />
                        ) : (
                          <Text style={styles.matchEmoji}>{picture.emoji}</Text>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
                <View style={styles.matchColumn}>
                    <CartoonText size={13} color={theme.colors.yellow} mode="simple">Words</CartoonText>
                    {round.choices.map((choice) => {
                      const pair = round.picturePairs?.find((picture) => picture.word === choice.value);
                      const matched = Boolean(pair && matchedPictureIds.includes(pair.id));
                      return (
                        <Pressable
                          key={choice.id}
                          style={[
                            styles.matchTile,
                            styles.wordTile,
                            matched && styles.matchMatched,
                            highlightedChoices.includes(choice.id) && styles.hintHighlighted,
                          ]}
                          onPress={() => answerChoice(choice)}
                          disabled={matched || Boolean(feedback) || Boolean(dialog) || isPaused || gameComplete}
                          accessibilityRole="button"
                          accessibilityLabel={`${choice.label}${matched ? ', matched' : ''}`}
                        >
                          <CartoonText size={17} color={theme.colors.ink} mode="simple">{choice.label}</CartoonText>
                        </Pressable>
                      );
                    })}
                </View>
              </View>
              {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
            </View>
          ) : gameId === 'vowel_consonant' ? (
            <View style={styles.vowelField}>
              <Animated.View style={{ transform: [{ translateX: vowelCardShake }] }}>
                <LinearGradient colors={vowelCardColors} style={[styles.vowelCard, { height: Math.min(windowHeight * 0.4, windowWidth * 0.78) }]}>
                  <Animated.View style={{ transform: [{ scale: vowelLetterScale }] }}>
                    <NativeText
                      allowFontScaling={false}
                      style={[
                        styles.vowelLetter,
                        { fontSize: Math.min(windowWidth * 0.4, 160, windowWidth * 1.25 / Math.max(1, (round.displayLetter ?? '').length)) },
                      ]}
                    >
                      {round.displayLetter ?? ''}
                    </NativeText>
                  </Animated.View>
                </LinearGradient>
              </Animated.View>
            </View>
          ) : (
            <View style={styles.instructionCard}>
              <Text style={styles.prompt}>
                {gameId === 'missing_letter' && revealedMissingLetter
                  ? round.prompt.replace('_', revealedMissingLetter)
                  : gameId === 'alphabet_order' && revealedOrderLetter
                    ? round.prompt.replace('_', revealedOrderLetter)
                    : round.prompt}
              </Text>
              {gameId === 'alphabet_matching' && round.targetLetter ? (
                <CartoonText size={Math.min(64, windowWidth * 0.18)} color={theme.colors.yellow} mode="outline">{round.targetLetter}</CartoonText>
              ) : null}
              {gameId === 'word_search' && round.wordSearchWords ? (
                <View style={styles.searchWordList}>
                  {round.wordSearchWords.map((word) => (
                    <Text key={word} style={[styles.searchWord, foundSearchWords.includes(word) && styles.searchWordFound]}>
                      {word}
                    </Text>
                  ))}
                </View>
              ) : null}
              {gameId !== 'guess_picture' && getLocalImageSource(round.image) ? (
                <Image
                  source={getLocalImageSource(round.image)}
                  style={[styles.wordImage, { width: Math.min(96, windowWidth * 0.27), height: Math.min(96, windowWidth * 0.27) }]}
                  accessibilityLabel={round.answer}
                />
              ) : gameId !== 'guess_picture' && round.emoji ? <Text style={styles.illustration}>{round.emoji}</Text> : null}
              <Pressable
                style={({ pressed }) => [styles.speakerButton, pressed && styles.pressed]}
                onPress={() => void speakTeacher(round.prompt)}
                accessibilityRole="button"
                accessibilityLabel="Hear the instructions again"
              >
                <Image source={brandAssets.icons.speaker} style={styles.speakerIcon} resizeMode="contain" />
                <Text style={styles.speakerText}>Hear Instructions</Text>
              </Pressable>
              {gameId === 'spell_word' || gameId === 'guess_picture' || gameId === 'picture_word_match' ? (
                <Pressable
                  style={({ pressed }) => [styles.speakerButton, pressed && styles.pressed]}
                  onPress={() => void speakTeacher(round.clue || round.answer)}
                  accessibilityRole="button"
                  accessibilityLabel="Hear word"
                >
                  <Image source={brandAssets.icons.speaker} style={styles.speakerIcon} resizeMode="contain" />
                  <Text style={styles.speakerText}>Hear Word</Text>
                </Pressable>
              ) : null}
              {gameId === 'word_scramble' || gameId === 'spell_word' ? (
                <CartoonText size={18} color={theme.colors.ink} mode="simple">{selected.length ? selected.map((item) => item.value).join(' ') : '_ '.repeat(round.answer.length)}</CartoonText>
              ) : null}
              {gameId === 'sentence_builder' ? <Text style={styles.answerSlots}>{selected.map((item) => item.value).join(' ') || 'Tap words in order'}</Text> : null}
              {round.clue && gameId === 'english_quiz' ? <Text style={styles.clue}>Think carefully, then choose one answer.</Text> : null}
              {hintMessage && gameId !== 'alphabet_matching' && !hintMessageId ? <Text style={styles.hintMessage}>{hintMessage}</Text> : null}
              {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
            </View>
          )}

          {gameId === 'picture_word_match' && round.mode === 'picture_match' ? null : (gameId === 'guess_picture' || gameId === 'picture_word_match') ? (
            <View style={styles.pictureChoiceGrid}>
              {round.choices.filter((choice) => !hidden.has(choice.id)).map((choice, index) => (
                <Pressable
                  key={choice.id}
                  style={({ pressed }) => [styles.pictureChoice, pressed && styles.pressed]}
                  onPress={() => answerChoice(choice)}
                  disabled={Boolean(feedback) || Boolean(dialog) || isPaused || gameComplete}
                  accessibilityRole="button"
                  accessibilityLabel={`Picture choice ${choice.label || index + 1}`}
                >
                  {getLocalImageSource(choice.image) ? (
                    <Image source={getLocalImageSource(choice.image)} style={styles.pictureChoiceImage} resizeMode="contain" />
                  ) : (
                    <Text style={styles.pictureChoiceEmoji}>{choice.emoji ?? choice.label ?? choice.value}</Text>
                  )}
                </Pressable>
              ))}
            </View>
          ) : round.mode === 'memory' ? (
            <>
              <View style={styles.memoryControls}>
                {previewCountdown !== null && (
                  <CartoonText size={18} color={theme.colors.yellow} mode="outline">{`Memorize: ${previewCountdown}s`}</CartoonText>
                )}
              </View>
              <View style={[styles.memoryGrid, { gap: Math.max(8, (windowWidth - 32) * 0.02) }]}>
                {round.cards?.map((card) => (
                  <Pressable
                    key={card.id}
                    style={({ pressed }) => [
                      styles.memoryCard,
                      matchedCards.includes(card.id) && styles.memoryMatched,
                      flippedCards.includes(card.id) && styles.memoryFlipped,
                      pressed && styles.pressed,
                    ]}
                    onPress={() => flipMemoryCard(card)}
                    disabled={Boolean(feedback) || Boolean(dialog) || gameComplete || isPaused || isPeeking || answerBusy.current || matchedCards.includes(card.id) || flippedCards.includes(card.id) || flippedCards.length >= 2}
                    accessibilityRole="button"
                    accessibilityLabel={card.label}
                  >
                    {card.image ? (
                      <Image source={getLocalImageSource(card.image)} style={styles.memoryCardImage} resizeMode="contain" />
                    ) : (
                      <Text style={styles.memoryCardEmoji}>{card.label}</Text>
                    )}
                  </Pressable>
                ))}
              </View>
            </>
          ) : (
            <View style={styles.choiceGrid}>
              {round.choices.filter((choice) => !hidden.has(choice.id)).map((choice) => (
                <Pressable
                  key={choice.id}
                  style={({ pressed }) => [
                    styles.choiceButton,
                    highlightedChoices.includes(choice.id) && styles.hintHighlighted,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => answerChoice(choice)}
                  disabled={Boolean(feedback) || Boolean(dialog) || isPaused || gameComplete}
                  accessibilityRole="button"
                  accessibilityLabel={choice.label}
                >
                  <CartoonText size={20} color={theme.colors.ink} mode="simple">{choice.label}</CartoonText>
                </Pressable>
              ))}
            </View>
          )}
        </ScrollView>
      </GameLayout>

      {rewardAmount !== null ? (
        <View pointerEvents="none" style={styles.coinScrim}>
          <View style={styles.coinPopup}>
            <Lexi pose="cheer" size={54} />
            <CartoonText size={22} color={theme.colors.ink} mode="simple">{`+${rewardAmount} points!`}</CartoonText>
          </View>
        </View>
      ) : null}

      {isPaused && !settingsVisible && !dialog && !gameComplete ? (
        <View style={styles.modalScrim}>
          <View style={styles.modal}>
            <CartoonText size={26} color={theme.colors.ink} mode="simple">Paused</CartoonText>
            <View style={styles.modalActions}>
              <GameButton label="Resume" onPress={() => setIsPaused(false)} variant="green" height={54} textSize={20} />
              <GameButton
                label="Settings"
                onPress={() => {
                  setIsPaused(true);
                  setSettingsVisible(true);
                  void stopNarrator();
                }}
                variant="blue"
                height={50}
                textSize={18}
              />
              <GameButton label="Home" onPress={() => confirmLeave('Home')} variant="red" height={50} textSize={18} />
              <GameButton label="Quit" onPress={() => confirmLeave('GameSelect')} variant="yellow" height={50} textSize={18} />
            </View>
          </View>
        </View>
      ) : null}

      {gameComplete ? (
        <View style={styles.modalScrim}>
          <View style={styles.modal}>
            <LevelCompleteBanner gameCompleted />
            <Lexi pose="cheer" size={100} />
            <CartoonText size={24} color={theme.colors.ink} mode="simple">Amazing!</CartoonText>
            <CartoonText size={14} color={theme.colors.ink} mode="simple">{dialog ?? ''}</CartoonText>
            <GameButton label="Play Again" onPress={() => navigation.navigate('Instruction', { gameId })} variant="yellow" height={52} textSize={18} />
            <GameButton label="Back to Games" onPress={() => void exitGame()} variant="green" height={54} textSize={18} />
          </View>
        </View>
      ) : dialog ? (
        <View style={styles.modalScrim}>
          <View style={styles.modal}>
            {resultTitle !== 'TRY AGAIN' ? <LevelCompleteBanner /> : null}
            <Lexi pose={resultTitle === 'TRY AGAIN' ? 'worried' : 'cheer'} size={90} />
            {resultTitle !== 'TRY AGAIN' ? <CartoonText size={24} color={theme.colors.ink} mode="simple">{resultTitle}</CartoonText> : null}
            <CartoonText size={16} color={theme.colors.ink} mode="simple">{dialog}</CartoonText>
            {resultTitle === 'TRY AGAIN' ? (
              <GameButton label="OK" onPress={() => setDialog(null)} variant="green" height={50} textSize={18} />
            ) : (
              <>
                <GameButton label="Continue" onPress={() => {
                  setDialog(null);
                  setFeedback(null);
                  void startNextRound().finally(() => { answerBusy.current = false; });
                }} variant="green" height={54} textSize={18} />
                <GameButton label="Quit" onPress={() => void returnToLevelMap()} variant="yellow" height={48} textSize={17} />
              </>
            )}
          </View>
        </View>
      ) : null}

      <SettingsModal
        visible={settingsVisible}
        onClose={() => {
          setSettingsVisible(false);
          setIsPaused(false);
        }}
      />
    </ScreenContainer>
  );
};

const vowelCardColors: [string, string] = [theme.colors.goConfirm, theme.colors.goConfirmDark];

const styles = StyleSheet.create({
  fieldScroll: { flex: 1, minHeight: 0 },
  fieldContent: { flexGrow: 1, justifyContent: 'center', gap: 8, paddingHorizontal: 4, paddingVertical: 8 },
  gameTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  pictureMatchField: { gap: 12 },
  matchColumns: { flexDirection: 'row', gap: 12 },
  matchColumn: { flex: 1, gap: 6 },
  matchTile: {
    width: '100%',
    minHeight: 56,
    borderWidth: 3,
    borderColor: theme.colors.ink,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.panelInset,
  },
  pictureMatchTile: { aspectRatio: 1, minHeight: 0 },
  matchSelected: { borderColor: theme.colors.playNext, borderWidth: 4 },
  matchMatched: { backgroundColor: theme.colors.goConfirm, borderColor: theme.colors.goConfirmDark },
  hintHighlighted: { borderColor: theme.colors.rewardStar, borderWidth: 4 },
  matchImage: { width: '90%', height: '90%' },
  matchEmoji: { fontSize: 48 },
  wordTile: { minHeight: 56 },
  feedback: { color: theme.colors.ink, textAlign: 'center', marginTop: 8, fontSize: 16, fontWeight: '700' },
  vowelField: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  vowelCard: { width: '90%', borderRadius: 20, borderWidth: 4, borderColor: theme.colors.ink, alignItems: 'center', justifyContent: 'center' },
  vowelLetter: { color: theme.colors.white, fontWeight: '900', textAlign: 'center', includeFontPadding: false },
  instructionCard: { gap: 10, alignItems: 'center' },
  prompt: { color: theme.colors.text, fontSize: 18, fontWeight: '700', textAlign: 'center', lineHeight: 24, maxWidth: '90%' },
  wordImage: { marginVertical: 8 },
  illustration: { fontSize: 64, marginVertical: 8 },
  speakerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.yellow,
    borderWidth: 3,
    borderColor: theme.colors.ink,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 8,
  },
  speakerIcon: { width: 22, height: 22 },
  speakerText: { color: theme.colors.ink, fontSize: 14, fontWeight: '800' },
  pressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
  answerSlots: { color: theme.colors.text, fontSize: 22, fontWeight: '700', letterSpacing: 8, marginVertical: 8 },
  clue: { color: theme.colors.cream, fontSize: 14, textAlign: 'center', marginTop: 8, fontStyle: 'italic' },
  hintMessage: { color: theme.colors.yellow, fontSize: 13, textAlign: 'center', marginTop: 4, fontWeight: '700' },
  searchWordList: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginVertical: 8 },
  searchWord: { color: theme.colors.text, fontSize: 16, fontWeight: '700' },
  searchWordFound: { color: theme.colors.goConfirm, textDecorationLine: 'line-through' },
  pictureChoiceGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  pictureChoice: { width: '45%', aspectRatio: 1, borderWidth: 3, borderColor: theme.colors.ink, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.panelInset },
  pictureChoiceImage: { width: '90%', height: '90%' },
  pictureChoiceEmoji: { fontSize: 48 },
  memoryControls: { marginBottom: 10, alignItems: 'center' },
  memoryGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  memoryCard: { width: '23%', aspectRatio: 1, borderWidth: 3, borderColor: theme.colors.ink, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.panelInset },
  memoryMatched: { backgroundColor: theme.colors.goConfirm, borderColor: theme.colors.goConfirmDark },
  memoryFlipped: { borderColor: theme.colors.playNext, borderWidth: 4 },
  memoryCardImage: { width: '90%', height: '90%' },
  memoryCardEmoji: { fontSize: 36 },
  choiceGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  choiceButton: { minWidth: '42%', minHeight: 56, paddingHorizontal: 16, paddingVertical: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.yellow, borderWidth: 3, borderColor: theme.colors.ink, borderRadius: 14 },
  hintPanel: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 4, paddingVertical: 4, gap: 8 },
  hintButton: { alignItems: 'center', justifyContent: 'center', position: 'relative' },
  hintIconDisabled: { opacity: 0.3 },
  hintCountBadge: {
    position: 'absolute',
    right: -4,
    top: -4,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 4,
    borderRadius: 11,
    backgroundColor: theme.colors.coral,
    borderWidth: 1.5,
    borderColor: theme.colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintCount: { color: theme.colors.white, fontSize: 11, fontWeight: '900' },
  modalScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(26, 10, 48, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modal: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: theme.colors.panelInset,
    borderWidth: 4,
    borderColor: theme.colors.panelRim,
    borderRadius: 24,
    padding: 18,
    gap: 12,
    alignItems: 'center',
  },
  modalActions: { width: '100%', gap: 10 },
  coinScrim: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  coinPopup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.colors.panelInset,
    borderWidth: 3,
    borderColor: theme.colors.panelRim,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  errorOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(26, 10, 48, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  errorCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: theme.colors.panelInset,
    borderWidth: 4,
    borderColor: theme.colors.panelRim,
    borderRadius: 24,
    padding: 24,
    gap: 16,
    alignItems: 'center',
  },
  errorText: { textAlign: 'center' },
  errorButtons: { flexDirection: 'row', gap: 10, width: '100%' },
});
