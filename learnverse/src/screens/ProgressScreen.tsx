import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Share, StyleSheet, View } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { Panel } from '../components/Panel';
import { CartoonText } from '../components/CartoonText';
import { ProgressBar } from '../components/ProgressBar';
import { GameAccuracySummary, getLocalScoreboardSummary, LocalScoreboardSummary } from '../progression/repository';
import { theme } from '../theme';

interface ProgressScreenProps {
  navigation: any;
}

export const ProgressScreen: React.FC<ProgressScreenProps> = ({ navigation }) => {
  const [scores, setScores] = useState<LocalScoreboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      setScores(await getLocalScoreboardSummary());
    } catch (error) {
      console.error('Unable to load local scores:', error);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const unsubscribe = navigation.addListener('focus', () => { void load(); });
    return unsubscribe;
  }, [load, navigation]);

  const bestGame = scores
    ? scores.games.filter((game) => game.attempts > 0)
      .reduce<GameAccuracySummary | null>((best, game) => !best || game.accuracy > best.accuracy ? game : best, null)
    : null;

  const printSummary = async () => {
    if (!scores) return;
    const lines = [
      `LearnVerse progress for ${scores.nickname} (Grade ${scores.grade})`,
      `Points available: ${scores.points}. Total points earned: ${scores.totalEarned}.`,
      ...scores.games.map((game) => `${game.title}: ${Math.round(game.accuracy * 100)}% accuracy, ${game.correct}/${game.attempts} correct, difficulty reached: ${game.difficultyReached ?? 'not played'}.`),
      'Content source: prototype sample questions; approved curriculum citations are pending.',
      'Checked by: qualified teacher review is pending.',
    ];
    await Share.share({ title: 'LearnVerse progress summary', message: lines.join('\n') });
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <GameButton label="Back" variant="yellow" width={94} height={48} textSize={18} onPress={() => navigation.goBack()} />
        {scores ? <CartoonText size={16} color={theme.colors.text} mode="simple">{`Grade ${scores.grade}`}</CartoonText> : null}
      </View>
      <CartoonText size={28} color={theme.colors.rewardStar} mode="outline" style={styles.title}>My Progress</CartoonText>
      {loading ? (
        <View style={styles.centered}><ActivityIndicator color={theme.colors.rewardStar} size="large" /></View>
      ) : failed ? (
        <View style={styles.centered}>
          <CartoonText size={16} color={theme.colors.text} mode="simple">Your scores could not load. Your saved progress is safe.</CartoonText>
          <GameButton label="Try again" variant="yellow" onPress={() => void load()} />
        </View>
      ) : !scores ? (
        <View style={styles.centered}>
          <CartoonText size={18} color={theme.colors.text} mode="simple">Finish setting up your learner profile to see your scores.</CartoonText>
        </View>
      ) : (
        <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Panel title="Overview" style={styles.scoreCard}>
            <CartoonText size={20} color={theme.colors.ink} mode="simple">{`My progress · Grade ${scores.grade}`}</CartoonText>
            <CartoonText size={16} color={theme.colors.ink} mode="simple">{`${scores.nickname} · ${scores.points} points available`}</CartoonText>
            <CartoonText size={12} color={theme.colors.ink} mode="simple">{`${scores.totalEarned} points earned on this device`}</CartoonText>
            <CartoonText size={11} color={theme.colors.ink} mode="simple">This device has one learner profile, so scores are shown as personal progress.</CartoonText>
          </Panel>
          <GameButton label="Print summary" variant="orange" height={52} textSize={17} onPress={() => void printSummary()} accessibilityLabel="Share or print progress summary" />
          {bestGame ? (
            <Panel title="Personal Best" style={styles.bestCard}>
              <CartoonText size={15} color={theme.colors.ink} mode="simple">{`${bestGame.title}`}</CartoonText>
              <CartoonText size={32} color={theme.colors.rewardStar} mode="outline">{`${Math.round(bestGame.accuracy * 100)}% accuracy`}</CartoonText>
              <ProgressBar progress={bestGame.accuracy} max={1} height={16} showPercent fillColor={theme.colors.goConfirm} trackColor={theme.colors.panelInset} />
              <CartoonText size={12} color={theme.colors.ink} mode="simple">{`${bestGame.correct} of ${bestGame.attempts} correct`}</CartoonText>
            </Panel>
          ) : null}
          <Panel title="Accuracy by Game" style={styles.accuracySection}>
            {scores.games.map((game) => (
              <View key={game.gameId} style={styles.gameCard}>
                <View style={styles.gameHeading}>
                  <CartoonText size={16} color={theme.colors.ink} mode="simple" style={styles.gameTitle}>{game.title}</CartoonText>
                  <CartoonText size={17} color={theme.colors.ink} mode="simple">{game.attempts ? `${Math.round(game.accuracy * 100)}%` : '—'}</CartoonText>
                </View>
                <ProgressBar progress={game.accuracy} max={1} height={10} fillColor={theme.colors.goConfirm} trackColor={theme.colors.panelInset} />
                {game.attempts ? <CartoonText size={12} color={theme.colors.ink} mode="simple">{`Difficulty reached: ${game.difficultyReached ?? 'Easy'}`}</CartoonText> : null}
                <CartoonText size={12} color={theme.colors.ink} mode="simple">
                  {game.attempts ? `${game.correct} correct of ${game.attempts} answers · best level ${Math.round(game.bestLevelAccuracy * 100)}%` : 'Play a round to start your score.'}
                </CartoonText>
              </View>
            ))}
          </Panel>
          <Panel title="Content review" style={styles.scoreCard}>
            <CartoonText size={12} color={theme.colors.ink} mode="simple">Source: Prototype sample questions; approved curriculum citations are pending.</CartoonText>
            <CartoonText size={12} color={theme.colors.ink} mode="simple">Checked by: Qualified teacher review is pending.</CartoonText>
          </Panel>
        </ScrollView>
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' },
  title: { textAlign: 'center', marginVertical: 10, width: '100%' },
  bodyScroll: { flex: 1, minHeight: 0, width: '100%' },
  content: { flexGrow: 1, gap: 14, paddingBottom: 24, width: '100%' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, width: '100%' },
  scoreCard: { gap: 5, padding: 14, width: '100%' },
  bestCard: { gap: 8, alignItems: 'center', padding: 12, width: '100%' },
  accuracySection: { gap: 10, padding: 12, width: '100%' },
  gameCard: { gap: 8, padding: 11, backgroundColor: theme.colors.panelInset, borderWidth: 2, borderColor: theme.colors.panelRim, borderRadius: 15 },
  gameHeading: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, width: '100%' },
  gameTitle: { flex: 1 },
});
