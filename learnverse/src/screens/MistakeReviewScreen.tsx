import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GameButton } from '../components/GameButton';
import { CartoonText } from '../components/CartoonText';
import { getPlayerGrade } from '../db/repositories';
import { MINI_GAME_REGISTRY } from '../games/registry';
import { getRecentMistakes, MistakeReviewItem } from '../progression/repository';
import { speakTeacher } from '../services/speech';
import { theme } from '../theme';

interface MistakeReviewScreenProps {
  navigation: any;
}

function getCorrectAnswer(payload: Record<string, unknown>): string {
  const rawOptions = payload.options;
  const answerIndex = Number(payload.answer_index);
  if (Array.isArray(rawOptions) && Number.isInteger(answerIndex) && answerIndex >= 0 && answerIndex < rawOptions.length) {
    const option = rawOptions[answerIndex];
    if (typeof option === 'string') return option;
    if (option && typeof option === 'object') {
      const value = option as Record<string, unknown>;
      const text = value.word ?? value.text ?? value.image;
      if (typeof text === 'string') return text.split('/').pop()?.replace(/\.[^.]+$/, '') ?? text;
    }
  }

  if (typeof payload.answer === 'number') return String(payload.answer);
  if (typeof payload.answer === 'string') return payload.answer;
  if (Array.isArray(payload.answer)) return payload.answer.map(String).join(' ');
  if (Array.isArray(payload.answers)) return payload.answers.map(String).join(', ');
  if (typeof payload.word === 'string') return payload.word;
  if (Array.isArray(payload.words)) return payload.words.map(String).join(', ');
  if (Array.isArray(payload.pairs)) {
    return payload.pairs.map((entry) => {
      if (!entry || typeof entry !== 'object') return '';
      const pair = entry as Record<string, unknown>;
      const right = pair.right && typeof pair.right === 'object'
        ? pair.right as Record<string, unknown>
        : {};
      const rightText = right.text ?? pair.word ?? right.image ?? right.emoji;
      return `${String(pair.left ?? '')} → ${String(rightText ?? '')}`;
    }).filter(Boolean).join(' · ');
  }
  if (Array.isArray(payload.answer_tokens)) return payload.answer_tokens.map(String).join(' ');
  return 'Try the question again in its game.';
}

function getPrompt(payload: Record<string, unknown>): string {
  const prompt = payload.question ?? payload.prompt;
  if (typeof prompt === 'string') return prompt;
  if (typeof payload.pattern === 'string') return `Complete the word: ${payload.pattern}`;
  return 'Review this question from your game.';
}

export const MistakeReviewScreen: React.FC<MistakeReviewScreenProps> = ({ navigation }) => {
  const [items, setItems] = useState<MistakeReviewItem[]>([]);
  const [grade, setGrade] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const selectedGrade = await getPlayerGrade();
        const mistakes = await getRecentMistakes(selectedGrade, 30);
        if (!active) return;
        setGrade(selectedGrade);
        setItems(mistakes);
      } catch (loadError) {
        console.error('Unable to load review questions:', loadError);
        if (active) setError('We could not load your review questions. Please try again later.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    const unsubscribe = navigation.addListener('focus', () => {
      setLoading(true);
      void load();
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [navigation]);

  const gameTitle = (gameId: string) => MINI_GAME_REGISTRY.find((game) => game.id === gameId)?.title ?? gameId;

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <GameButton label="Back" variant="blue" width={100} height={48} textSize={18} onPress={() => navigation.goBack()} />
        <CartoonText size={17} color={theme.cream} mode="simple">{`Grade ${grade}`}</CartoonText>
      </View>
      <CartoonText size={26} color={theme.yellow} mode="outline" style={styles.title}>Review and practice</CartoonText>
      <CartoonText size={14} color={theme.cream} mode="simple" style={styles.subtitle}>
        Look back at questions you missed. Reveal an answer when you are ready.
      </CartoonText>

      {loading ? (
        <View style={styles.centered}><ActivityIndicator color={theme.yellow} size="large" /></View>
      ) : error ? (
        <View style={styles.centered}><CartoonText size={16} color={theme.cream} mode="simple" style={styles.centerText}>{error}</CartoonText></View>
      ) : items.length === 0 ? (
        <View style={styles.centered}>
          <CartoonText size={20} color={theme.cream} mode="simple" style={styles.centerText}>
            {`No missed questions have been saved for Grade ${grade} yet. Keep learning and come back to review!`}
          </CartoonText>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {items.map((item) => {
            const game = gameTitle(item.game);
            const answer = getCorrectAnswer(item.payload);
            const prompt = getPrompt(item.payload);
            const isRevealed = Boolean(revealed[item.questionId]);
            return (
              <View key={`${item.game}-${item.questionId}`} style={styles.card}>
                <View style={styles.cardHeading}>
                  <CartoonText size={16} color={theme.ink} mode="simple" style={styles.gameName}>{game}</CartoonText>
                  <CartoonText size={12} color={theme.ink} mode="simple">{`${item.tier} · Level ${item.level} · ${item.stage}`}</CartoonText>
                </View>
                {item.lesson ? <CartoonText size={12} color={theme.ink} mode="simple">{item.lesson}</CartoonText> : null}
                <CartoonText size={15} color={theme.ink} mode="simple" style={styles.prompt}>{prompt}</CartoonText>
                <View style={styles.actions}>
                  <GameButton
                    label={isRevealed ? 'Hide answer' : 'Show answer'}
                    variant="yellow"
                    height={46}
                    textSize={16}
                    onPress={() => setRevealed((current) => ({ ...current, [item.questionId]: !current[item.questionId] }))}
                  />
                  <GameButton label="Hear question" variant="blue" height={46} textSize={15} onPress={() => void speakTeacher(prompt)} />
                </View>
                {isRevealed ? (
                  <View style={styles.answer}>
                    <CartoonText size={14} color={theme.ink} mode="simple">{`Answer: ${answer}`}</CartoonText>
                    <GameButton label="Hear answer" variant="green" height={48} textSize={15} onPress={() => void speakTeacher(answer)} />
                  </View>
                ) : null}
                <CartoonText size={11} color={theme.ink} mode="simple">
                  {`${item.mistakeCount} missed attempt${item.mistakeCount === 1 ? '' : 's'} · ${item.teacherReviewed ? 'Teacher reviewed' : 'Teacher review not recorded'}`}
                </CartoonText>
              </View>
            );
          })}
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: 'transparent', paddingHorizontal: 14 },
  header: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { marginTop: 6, textAlign: 'center' },
  subtitle: { textAlign: 'center', marginTop: 4, marginBottom: 12 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22 },
  centerText: { textAlign: 'center', lineHeight: 23 },
  list: { gap: 14, paddingBottom: 28 },
  card: { gap: 10, padding: 14, backgroundColor: theme.cream, borderWidth: 4, borderColor: theme.ink, borderRadius: 20 },
  cardHeading: { gap: 2 },
  gameName: { fontWeight: '700' },
  prompt: { lineHeight: 22 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  answer: { gap: 8, padding: 10, backgroundColor: theme.white, borderRadius: 14 },
});
