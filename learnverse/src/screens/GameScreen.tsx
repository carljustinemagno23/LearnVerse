import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { CurrencyPill } from '../components/CurrencyPill';
import { CartoonText } from '../components/CartoonText';
import { LexiBubble } from '../components/Lexi';
import { theme } from '../theme';
import { createDeckPicker } from '../games/deckPicker';
import { getPlayer, getWalletPoints } from '../db/repositories';
import { getQuestions, Question } from '../db/repositories/contentRepository';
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
import HINTS_CONFIG from '../config/hints.json';

type GameStackParamList = {
  Game: { gameId: string; tier?: Tier; level?: number } | undefined;
  Celebration: { gameTitle?: string; level?: number; pointsAwarded?: number; message?: string; gameId?: string } | undefined;
};

type GameScreenProps = NativeStackScreenProps<GameStackParamList, 'Game'>;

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
  const [grade, setGrade] = useState<2 | 3>(3);
  const [tier, setTier] = useState<Tier>('Beginner');
  const [level, setLevel] = useState(1);
  const [stage, setStage] = useState<Stage>('Easy');
  const [bar, setBar] = useState(0);
  const [wallet, setWallet] = useState(0);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [question, setQuestion] = useState<Question | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [comboAnswers, setComboAnswers] = useState<string[]>([]);
  const [feedback, setFeedback] = useState('Choose the best answer!');
  const [hintOpen, setHintOpen] = useState(false);
  const [hintIndex, setHintIndex] = useState(0);
  const [seconds, setSeconds] = useState(30);
  const [busy, setBusy] = useState(false);
  const handled = useRef(false);
  const deck = useMemo(() => createDeckPicker(), []);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [player, progress, points] = await Promise.all([
        getPlayer(),
        route.params?.tier && route.params.level
          ? startLevelAt(gameId, route.params.tier, route.params.level)
          : startLevelAttempt(gameId),
        getWalletPoints(),
      ]);
      if (!active) return;
      const learnerGrade = player?.grade_level === 2 ? 2 : 3;
      setGrade(learnerGrade);
      setTier(progress.tier);
      setLevel(progress.level);
      setStage(progress.stage);
      setBar(progress.barSegments);
      setWallet(points);
      const rows = await getQuestions(gameId, learnerGrade, progress.tier, progress.level, progress.stage);
      if (!active) return;
      setQuestions(rows);
    })().catch((error) => {
      console.error('Unable to start game:', error);
      setFeedback('This level could not be loaded.');
    });
    return () => { active = false; };
  }, [gameId]);

  useEffect(() => {
    if (questions.length === 0) return;
    const key = `${grade}/${tier}/${level}/${stage}`;
    const index = deck(key, questions.length);
    setQuestion(questions[index]);
    setSelected([]);
    setComboAnswers([]);
    setSeconds(stage === 'Hard' ? 20 : stage === 'Normal' ? 25 : 30);
  }, [deck, grade, level, questions, stage, tier]);

  useEffect(() => {
    if (!question || busy || handled.current) return;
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
  }, [question, busy]);

  const payload = question?.payload as Payload | undefined;

  const submitAnswer = async (timedOut = false) => {
    if (!question || !payload || busy || handled.current) return;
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
        const streakBefore = await getConsecutiveCorrectAnswers();
        const award = pointsAwardForAnswer(true, streakBefore - 1);
        await addWalletPoints(award, 'game_reward');
        setWallet((current) => current + award);
        setFeedback('Great answer!');
        void speakTeacher('Great answer!');
      } else {
        setFeedback(timedOut ? 'Time is up. Try the next clue.' : 'Not quite. You can keep going.');
        void speakTeacher(timedOut ? 'Time is up.' : 'Try the next clue.');
      }

      await saveProgress(gameId, outcome.state);
      setBar(outcome.state.barSegments);
      setStage(outcome.state.stage);

      if (isLevelPassed(outcome.state.barSegments)) {
        handled.current = true;
        await markLevelCompleted(gameId, tier, level, outcome.state.barSegments / 12);
        const advance = advanceAfterMastery(outcome.state);
        if (advance.unlockedTier) {
          await ensureTierUnlocked(gameId, advance.unlockedTier);
        }
        await saveProgress(gameId, advance.state);
        navigation.navigate('Celebration', {
          gameTitle: gameId,
          level,
          pointsAwarded: wallet,
          gameId,
        });
        return;
      }

      const nextRows = await getQuestions(gameId, grade, tier, level, outcome.state.stage);
      setQuestions(nextRows);
    } catch (error) {
      console.error('Unable to save answer:', error);
      setFeedback('The answer could not be saved. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const hintCatalog = grade === 2
    ? (HINTS_CONFIG as unknown as { grade2: { hints: Array<{ key: string; name: string; cost: number }> } }).grade2.hints
    : (HINTS_CONFIG as unknown as { grade3: { hints: Array<{ key: string; name: string; cost: number }> } }).grade3.hints;

  const hintPayload = payload?.hints?.[hintCatalog[hintIndex]?.key] as Record<string, unknown> | undefined;
  const hintText = typeof hintPayload?.text === 'string'
    ? hintPayload.text
    : typeof hintPayload?.tts === 'string'
      ? hintPayload.tts
      : JSON.stringify(hintPayload ?? {});

  const toggleToken = (index: number) => {
    setSelected((current) => current.includes(index)
      ? current.filter((item) => item !== index)
      : [...current, index]);
  };

  if (!payload) {
    return (
      <ScreenContainer>
        <View style={styles.centered}>
          <LexiBubble pose="thinking" size={96} message="Loading your questions..." textSize={14} />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.exit} accessibilityRole="button" accessibilityLabel="Quit level">
          <CartoonText size={16} color={theme.colors.ink} mode="simple">QUIT</CartoonText>
        </Pressable>
        <CartoonText size={15} color={theme.colors.text} mode="outline">{`${tier} · L${level}`}</CartoonText>
        <CurrencyPill points={wallet} />
      </View>
      <View style={styles.hud}>
        <View style={styles.timer}><CartoonText size={16} color={theme.colors.ink} mode="simple">{`${seconds}s`}</CartoonText></View>
        <View style={styles.bar}>
          {Array.from({ length: 12 }, (_, index) => (
            <View key={index} style={[styles.segment, index < bar && styles.segmentActive, index === 8 && styles.passSegment]} />
          ))}
        </View>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {question?.teacherReviewed === false ? (
          <CartoonText size={11} color={theme.colors.ink} mode="simple" style={styles.review}>Needs teacher review</CartoonText>
        ) : null}
        <View style={styles.card}>
          <CartoonText size={20} color={theme.colors.ink} mode="simple" style={styles.stem}>{payload.stem}</CartoonText>
        </View>

        {payload.type === 'mcq' && payload.choices?.map((choice, index) => (
          <GameButton key={`${choice}-${index}`} label={choice} width="100%" height={56} variant={selected[0] === index ? 'yellow' : 'green'} uppercase={false}
            onPress={() => setSelected([index])} />
        ))}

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
              {payload.tokens?.map((token, index) => (
                <Pressable key={`${token}-${index}`} onPress={() => toggleToken(index)} style={[styles.answerTile, selected.includes(index) && styles.selectedTile]}>
                  <CartoonText size={16} color={theme.colors.ink} mode="simple">{token}</CartoonText>
                </Pressable>
              ))}
            </View>
          </>
        )}

        {payload.type === 'combo' && payload.parts?.map((part, partIndex) => (
          <View key={part.stem} style={styles.card}>
            <CartoonText size={16} color={theme.colors.ink} mode="simple">{part.stem}</CartoonText>
            {part.choices.map((choice) => (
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

      <View style={styles.footer}>
        <LexiBubble pose="cheer" size={52} message={feedback} textSize={11} />
        <Pressable onPress={() => setHintOpen(true)} style={styles.hintButton} accessibilityRole="button" accessibilityLabel="Show hint">
          <CartoonText size={15} color={theme.colors.ink} mode="simple">HINT</CartoonText>
        </Pressable>
        <GameButton label="Check" width="42%" height={52} variant="yellow" onPress={() => void submitAnswer()} disabled={busy} />
      </View>

      <Modal visible={hintOpen} transparent animationType="fade" onRequestClose={() => setHintOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {hintCatalog.map((hint, index) => (
              <Pressable key={hint.key} onPress={() => setHintIndex(index)} style={[styles.hintRow, hintIndex === index && styles.selectedHint]}>
                <CartoonText size={15} color={theme.colors.ink} mode="simple">{`${hint.name} · ${hint.cost}`}</CartoonText>
              </Pressable>
            ))}
            <View style={styles.card}><CartoonText size={15} color={theme.colors.ink} mode="simple">{hintText}</CartoonText></View>
            <GameButton label="Close" variant="yellow" height={48} onPress={() => setHintOpen(false)} />
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { minHeight: 56, width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  exit: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 2, borderColor: theme.colors.ink, backgroundColor: theme.colors.coral },
  hud: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  timer: { width: 48, height: 48, borderRadius: 24, backgroundColor: theme.colors.cream, borderWidth: 3, borderColor: theme.colors.ink, alignItems: 'center', justifyContent: 'center' },
  bar: { flex: 1, height: 22, flexDirection: 'row', gap: 2, padding: 3, borderWidth: 2, borderColor: theme.colors.ink, borderRadius: 12, backgroundColor: theme.colors.panelInset },
  segment: { flex: 1, borderRadius: 5, backgroundColor: theme.colors.locked },
  segmentActive: { backgroundColor: theme.colors.yellow },
  passSegment: { borderLeftWidth: 3, borderLeftColor: theme.colors.ink },
  scroll: { flex: 1, width: '100%' },
  scrollContent: { gap: 10, paddingBottom: 12 },
  card: { width: '100%', backgroundColor: theme.colors.panelInset, borderWidth: 3, borderColor: theme.colors.panelRim, borderRadius: 18, padding: 14, gap: 10 },
  stem: { textAlign: 'center' },
  review: { textAlign: 'center', backgroundColor: theme.colors.coral, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'center' },
  answerRow: { minHeight: 52, width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 6, backgroundColor: theme.colors.cream, borderRadius: 14, borderWidth: 2, borderColor: theme.colors.ink, padding: 6 },
  tokenGrid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  answerTile: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 3, borderColor: theme.colors.ink, backgroundColor: theme.colors.sky, paddingHorizontal: 10 },
  selectedTile: { backgroundColor: theme.colors.yellow },
  footer: { minHeight: 72, width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  hintButton: { width: 62, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 3, borderColor: theme.colors.ink, backgroundColor: theme.colors.coral },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(27,27,47,0.75)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  modalCard: { width: '100%', maxWidth: 480, backgroundColor: theme.colors.panel, borderWidth: 3, borderColor: theme.colors.ink, borderRadius: 20, padding: 16, gap: 10 },
  hintRow: { minHeight: 48, justifyContent: 'center', borderRadius: 12, borderWidth: 2, borderColor: theme.colors.ink, backgroundColor: theme.colors.cream, paddingHorizontal: 10 },
  selectedHint: { backgroundColor: theme.colors.yellow },
});
