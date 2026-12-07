import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { Panel } from '../components/Panel';
import { CartoonText } from '../components/CartoonText';
import { ProgressBar } from '../components/ProgressBar';
import { IconTile } from '../components/IconTile';
import { theme } from '../theme';
import { getLongestCorrectStreak, getPerGameAccuracy } from '../db/repositories/scoreboardRepository';
import { getWalletSummary } from '../db/repositories/walletRepository';
import { getPlayer, listTrophies, Trophy } from '../db/repositories';
import { getGameRegistry } from '../games/registry';

interface ScoreboardScreenProps {
  navigation: { goBack: () => void; navigate: (screen: 'TrophyRoom') => void; addListener: (event: 'focus', callback: () => void) => () => void };
}

type Accuracy = Record<string, { correct: number; attempts: number; accuracy: number }>;

export const ScoreboardScreen: React.FC<ScoreboardScreenProps> = ({ navigation }) => {
  const [grade, setGrade] = useState<number | null>(null);
  const [accuracy, setAccuracy] = useState<Accuracy>({});
  const [longestStreak, setLongestStreak] = useState(0);
  const [stars, setStars] = useState(0);
  const [trophies, setTrophies] = useState<Trophy[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const player = await getPlayer();
      const selectedGrade = player?.grade_level ?? 3;
      const [accuracyData, streak, wallet, trophyData] = await Promise.all([
        getPerGameAccuracy(selectedGrade),
        getLongestCorrectStreak(selectedGrade),
        getWalletSummary(),
        listTrophies(),
      ]);
      setGrade(selectedGrade);
      setAccuracy(accuracyData);
      setLongestStreak(streak);
      setStars(wallet.totalEarned);
      setTrophies(trophyData);
    } catch (error) {
      console.error('Failed to load personal progress:', error);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return navigation.addListener('focus', () => { void load(); });
  }, [load, navigation]);

  const bestAccuracy = Math.max(0, ...Object.values(accuracy).map((item) => item.accuracy));

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <IconTile icon="back" size={48} onPress={() => navigation.goBack()} accessibilityLabel="Back" />
        <CartoonText size={23} color={theme.colors.rewardStar} mode="outline" style={styles.title}>My Best</CartoonText>
        <View style={{ width: 48 }} />
      </View>
      {loading ? (
        <View style={styles.centered}><ActivityIndicator color={theme.colors.rewardStar} size="large" /></View>
      ) : failed ? (
        <View style={styles.centered}>
          <CartoonText size={16} color={theme.colors.text} mode="simple">Progress could not load. Your saved data is safe.</CartoonText>
          <GameButton label="Try again" variant="yellow" onPress={() => void load()} />
        </View>
      ) : (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <CartoonText size={15} color={theme.colors.text} mode="outline" style={styles.grade}>{`Grade ${grade}`}</CartoonText>
          <Panel title="My Best" style={styles.panel}>
            <View style={styles.bestGrid}>
              <View style={styles.bestStat}>
                <CartoonText size={12} color={theme.colors.ink} mode="simple">BEST ACCURACY</CartoonText>
                <CartoonText size={26} color={theme.colors.rewardStar} mode="outline">{`${Math.round(bestAccuracy * 100)}%`}</CartoonText>
              </View>
              <View style={styles.bestStat}>
                <CartoonText size={12} color={theme.colors.ink} mode="simple">LONGEST STREAK</CartoonText>
                <CartoonText size={26} color={theme.colors.goConfirmDark} mode="outline">{String(longestStreak)}</CartoonText>
              </View>
              <View style={styles.bestStat}>
                <CartoonText size={12} color={theme.colors.ink} mode="simple">TOTAL STARS</CartoonText>
                <CartoonText size={26} color={theme.colors.settingsSecondary} mode="outline">{String(stars)}</CartoonText>
              </View>
            </View>
          </Panel>

          <Panel title="Accuracy by Game" style={styles.panel}>
            {getGameRegistry(grade === 2 ? 2 : 3).map((game) => {
              const score = accuracy[game.id];
              const percent = score?.attempts ? Math.round(score.accuracy * 100) : 0;
              return (
                <View key={game.id} style={styles.gameRow}>
                  <View style={styles.gameHeading}>
                    <CartoonText size={15} color={theme.colors.ink} mode="simple" style={styles.gameName}>{game.title}</CartoonText>
                    <CartoonText size={15} color={theme.colors.ink} mode="simple">{`${percent}%`}</CartoonText>
                  </View>
                  <ProgressBar progress={score?.accuracy ?? 0} max={1} height={14} fillColor={theme.colors.goConfirm} trackColor={theme.colors.panelInset} />
                  <CartoonText size={11} color={theme.colors.ink} mode="simple">
                    {score?.attempts ? `${score.correct} of ${score.attempts} correct` : 'No answers yet'}
                  </CartoonText>
                </View>
              );
            })}
          </Panel>

          <Panel title="Trophy Shelf" style={styles.panel}>
            <View style={styles.trophyGrid}>
              {trophies.map((trophy) => (
                <View key={trophy.id} style={[styles.trophy, !trophy.unlockedAt && styles.lockedTrophy]}>
                  <CartoonText size={24} color={theme.colors.ink} mode="simple">{trophy.unlockedAt ? '🏆' : '🔒'}</CartoonText>
                  <CartoonText size={10} color={theme.colors.ink} mode="simple" numberOfLines={2} style={styles.trophyName}>
                    {trophy.name}
                  </CartoonText>
                </View>
              ))}
            </View>
            <GameButton label="Trophy Room" variant="yellow" height={48} onPress={() => navigation.navigate('TrophyRoom')} />
          </Panel>
        </ScrollView>
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56, width: '100%' },
  title: { flex: 1, textAlign: 'center' },
  scroll: { flex: 1, minHeight: 0, width: '100%' },
  content: { flexGrow: 1, gap: 12, paddingBottom: 24 },
  grade: { width: '100%', textAlign: 'center' },
  panel: { padding: 14, gap: 10 },
  bestGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  bestStat: { minWidth: '30%', flex: 1, minHeight: 76, alignItems: 'center', justifyContent: 'center', padding: 8, gap: 2, borderRadius: 12, backgroundColor: theme.colors.cream },
  gameRow: { gap: 4, paddingVertical: 6 },
  gameHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  gameName: { flex: 1, minWidth: 0 },
  trophyGrid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  trophy: { width: '30%', minHeight: 82, alignItems: 'center', justifyContent: 'center', padding: 6, gap: 4, borderWidth: 2, borderColor: theme.colors.ink, borderRadius: 12, backgroundColor: theme.colors.yellow },
  lockedTrophy: { opacity: 0.48, backgroundColor: theme.colors.panelInset },
  trophyName: { textAlign: 'center' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
});
