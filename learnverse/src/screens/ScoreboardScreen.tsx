import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { Panel } from '../components/Panel';
import { CartoonText } from '../components/CartoonText';
import { ProgressBar } from '../components/ProgressBar';
import { LexiBubble } from '../components/Lexi';
import { theme } from '../theme';
import { getPlayer, getPlayerScoreboardSummary, getPerGameAccuracy, updateScoreboardEntry } from '../db/repositories';
import { IconTile } from '../components/IconTile';
import { GRADE3_GAME_REGISTRY } from '../games/registry';

interface ScoreboardScreenProps {
  navigation: any;
}

type TabType = 'overall' | 'grade3';

const TAB_LABELS: Record<TabType, string> = {
  overall: 'Overall',
  grade3: 'Grade 3',
};

const TAB_GRADES: Record<TabType, number | null> = {
  overall: null,
  grade3: 3,
};

export const ScoreboardScreen: React.FC<ScoreboardScreenProps> = ({ navigation }) => {
  const [activeTab, setActiveTab] = useState<TabType>('overall');
  const [summary, setSummary] = useState<{ currentPlayer: any; entries: any[]; percentile: number | null; rank: number; totalInGrade: number } | null>(null);
  const [perGameAccuracy, setPerGameAccuracy] = useState<Record<string, { correct: number; attempts: number; accuracy: number }>>({});
  const [loading, setLoading] = useState(true);
  const [profileGrade, setProfileGrade] = useState<number | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    try {
      await updateScoreboardEntry();
      const grade = TAB_GRADES[activeTab];
      const [player, summaryData, accuracyData] = await Promise.all([
        getPlayer(),
        getPlayerScoreboardSummary(grade ?? undefined),
        getPerGameAccuracy(),
      ]);
      setProfileGrade(player?.grade_level ?? null);
      setSummary(summaryData);
      setPerGameAccuracy(accuracyData);
    } catch (error) {
      console.error('Failed to load scoreboard:', error);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => navigation.addListener('focus', () => { void loadData(); }), [loadData, navigation]);

  const { currentPlayer, entries, percentile, rank, totalInGrade } = summary ?? { currentPlayer: null, entries: [], percentile: null, rank: 0, totalInGrade: 0 };
  const grade = TAB_GRADES[activeTab] ?? (currentPlayer?.grade ?? 3);

  const getLexiComment = (percentile: number | null) => {
    return percentile === null
      ? "Keep practicing and celebrate your own progress!"
      : "You're making progress. Keep learning!";
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <IconTile icon="back" size={48} onPress={() => navigation.goBack()} accessibilityLabel="Back" />
        <CartoonText size={24} color={theme.colors.rewardStar} mode="outline" style={styles.title}>Scoreboard</CartoonText>
        <View style={{ width: 48 }} />
      </View>

      <View style={styles.tabs}>
        {(Object.keys(TAB_LABELS) as TabType[]).map((tab) => (
          <GameButton
            key={tab}
            label={TAB_LABELS[tab]}
            variant={activeTab === tab ? 'blue' : 'locked'}
            height={48}
            textSize={14}
            onPress={() => setActiveTab(tab)}
            width="48%"
          />
        ))}
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={theme.colors.rewardStar} size="large" />
        </View>
      ) : loadFailed ? (
        <View style={styles.centered}>
          <CartoonText size={16} color={theme.colors.text} mode="simple" style={styles.centerText}>Scores could not load. Your saved progress is safe.</CartoonText>
          <GameButton label="Try again" variant="yellow" onPress={() => void loadData()} />
        </View>
      ) : currentPlayer ? (
        <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Panel title="Your Score" style={styles.rankPanel}>
            <View style={styles.rankRow}>
              <View style={styles.rankMain}>
                <CartoonText size={48} color={theme.colors.rewardStar} mode="outline" style={styles.rankNumber}>{`#${rank}`}</CartoonText>
                <CartoonText size={16} color={theme.colors.text} mode="simple" style={styles.rankLabel}>
                  {`Saved local score for Grade ${grade}`}
                </CartoonText>
              </View>
            </View>
            <LexiBubble pose="cheer" size={56} message={getLexiComment(percentile)} textSize={12} stacked />
          </Panel>

          <Panel title="Your Stats" style={styles.statsPanel}>
            <View style={styles.statsGrid}>
              <View style={styles.statCard}>
                <CartoonText size={12} color={theme.colors.text} mode="simple" style={styles.statLabel}>TOTAL POINTS</CartoonText>
                <CartoonText size={32} color={theme.colors.rewardStar} mode="outline" style={styles.statValue}>{String(currentPlayer.total_points.toLocaleString())}</CartoonText>
              </View>
              <View style={styles.statCard}>
                <CartoonText size={12} color={theme.colors.text} mode="simple" style={styles.statLabel}>LEVELS DONE</CartoonText>
                <CartoonText size={32} color={theme.colors.goConfirm} mode="outline" style={styles.statValue}>{String(currentPlayer.levels_completed)}</CartoonText>
              </View>
              <View style={styles.statCard}>
                <CartoonText size={12} color={theme.colors.text} mode="simple" style={styles.statLabel}>GAMES PLAYED</CartoonText>
                <CartoonText size={32} color={theme.colors.playNext} mode="outline" style={styles.statValue}>{String(currentPlayer.games_played)}</CartoonText>
              </View>
              <View style={styles.statCard}>
                <CartoonText size={12} color={theme.colors.text} mode="simple" style={styles.statLabel}>BEST ACCURACY</CartoonText>
                <CartoonText size={32} color={theme.colors.settingsSecondary} mode="outline" style={styles.statValue}>{`${Math.round(currentPlayer.best_accuracy * 100)}%`}</CartoonText>
              </View>
            </View>
          </Panel>

          <Panel title="Per-Game Accuracy" style={styles.accuracyPanel}>
            <View style={styles.accuracyList}>
              {Object.entries(perGameAccuracy).map(([gameId, data]) => (
                <View key={gameId} style={styles.accuracyRow}>
                  <CartoonText size={14} color={theme.colors.text} mode="simple" style={styles.gameName}>
                    {GRADE3_GAME_REGISTRY.find((game) => game.id === gameId)?.title ?? gameId}
                  </CartoonText>
                  <View style={styles.accuracyBar}>
                    <ProgressBar progress={data.accuracy} max={1} height={12} fillColor={theme.colors.goConfirm} trackColor={theme.colors.panelInset} />
                    <CartoonText size={12} color={theme.colors.text} mode="simple" style={styles.accuracyValue}>
                      {`${Math.round(data.accuracy * 100)}% (${data.correct}/${data.attempts})`}
                    </CartoonText>
                  </View>
                </View>
              ))}
              {Object.keys(perGameAccuracy).length === 0 && (
                <CartoonText size={14} color={theme.colors.locked} mode="simple" style={styles.emptyAccuracy}>
                  Play games to see accuracy stats
                </CartoonText>
              )}
            </View>
          </Panel>

          <Panel title={`Leaderboard: ${TAB_LABELS[activeTab]}`} style={styles.leaderboardPanel}>
            {entries.length >= 3 ? (
              <View style={styles.podium} accessibilityLabel="Top three players">
                {entries.slice(0, 3).map((entry, index) => (
                  <View key={`podium-${entry.id}`} style={[styles.podiumPlace, index === 0 && styles.podiumWinner]}>
                    <CartoonText size={18} color={theme.colors.ink} mode="simple">{index === 0 ? '\u2605' : `#${index + 1}`}</CartoonText>
                    <CartoonText size={12} color={theme.colors.ink} mode="simple" numberOfLines={1}>{entry.learner_id === currentPlayer?.learner_id ? 'You' : entry.nickname}</CartoonText>
                    <CartoonText size={12} color={theme.colors.ink} mode="simple">{entry.total_points.toLocaleString()}</CartoonText>
                  </View>
                ))}
              </View>
            ) : null}
            <View style={styles.leaderboardList}>
              {entries.slice(0, 10).map((entry, index) => (
                <View key={entry.id} style={[
                  styles.leaderboardRow,
                  entry.learner_id === currentPlayer?.learner_id && styles.currentPlayerRow,
                ]}>
                  <CartoonText size={18} color={theme.colors.ink} mode="simple" style={styles.rankBadge}>{index + 1}</CartoonText>
                  <CartoonText size={16} color={entry.learner_id === currentPlayer?.learner_id ? theme.colors.rewardStar : theme.colors.text} mode="simple" style={styles.playerName}>
                    {entry.learner_id === currentPlayer?.learner_id ? `${entry.nickname} (You)` : entry.nickname}
                  </CartoonText>
<CartoonText size={16} color={theme.colors.rewardStar} mode="outline" style={styles.playerPoints}>
                      {String(entry.total_points.toLocaleString())}
                    </CartoonText>
                </View>
              ))}
              {entries.length === 0 && (
                <CartoonText size={14} color={theme.colors.locked} mode="simple" style={styles.emptyLeaderboard}>
                  No players yet for this grade
                </CartoonText>
              )}
            </View>
          </Panel>
        </ScrollView>
      ) : profileGrade !== null ? (
        <View style={styles.centered}>
          <CartoonText size={16} color={theme.colors.text} mode="simple" style={styles.centerText}>
            {`Your learner profile is Grade ${profileGrade}. Choose Overall or Grade ${profileGrade} to see your scores.`}
          </CartoonText>
        </View>
      ) : (
        <View style={styles.centered}>
          <CartoonText size={16} color={theme.colors.text} mode="simple" style={styles.centerText}>
            Complete onboarding to see the scoreboard.
          </CartoonText>
        </View>
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
    width: '100%',
  },
  title: {
    textAlign: 'center',
    width: '100%',
  },
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 6,
    marginVertical: 10,
    width: '100%',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    width: '100%',
  },
  centerText: {
    textAlign: 'center',
    lineHeight: 22,
  },
  content: {
    flexGrow: 1,
    gap: 14,
    paddingBottom: 28,
    width: '100%',
  },
  bodyScroll: { flex: 1, minHeight: 0, width: '100%' },
  rankPanel: {
    padding: 16,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    flexWrap: 'wrap',
  },
  rankMain: {
    flex: 1,
    minWidth: 140,
    alignItems: 'center',
  },
  rankNumber: {
    fontWeight: '900',
  },
  rankLabel: {
    textAlign: 'center',
    marginTop: 4,
  },
  smallNote: {
    marginTop: 6,
    textAlign: 'center',
  },
  percentileArea: {
    width: 140,
    alignItems: 'center',
  },
  percentileLabel: {
    marginTop: 4,
    textAlign: 'center',
  },
  statsPanel: {
    padding: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: theme.colors.panelInset,
    borderWidth: 2,
    borderColor: theme.colors.panelRim,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
  },
  statLabel: {
    textAlign: 'center',
    marginBottom: 4,
  },
  statValue: {
    fontWeight: '900',
  },
  accuracyPanel: {
    padding: 16,
  },
  accuracyList: {
    gap: 10,
  },
  accuracyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  gameName: {
    flex: 1,
    textAlign: 'left',
    minWidth: 100,
  },
  accuracyBar: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 120,
  },
  accuracyValue: {
    minWidth: 80,
    textAlign: 'right',
  },
  emptyAccuracy: {
    textAlign: 'center',
    padding: 20,
  },
  leaderboardPanel: {
    padding: 16,
  },
  podium: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 8, marginBottom: 10 },
  podiumPlace: { flex: 1, minHeight: 68, justifyContent: 'flex-end', alignItems: 'center', gap: 3, padding: 7, borderRadius: 12, borderWidth: 2, borderColor: theme.colors.panelRim, backgroundColor: theme.colors.panelInset },
  podiumWinner: { minHeight: 86, backgroundColor: theme.colors.rewardStar },
  leaderboardList: {
    gap: 8,
  },
  leaderboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    backgroundColor: theme.colors.panelInset,
    borderWidth: 2,
    borderColor: theme.colors.panelRim,
    borderRadius: 12,
    gap: 12,
  },
  currentPlayerRow: {
    backgroundColor: theme.colors.rewardStar,
    borderColor: theme.colors.rewardStarDark,
  },
  rankBadge: {
    width: 36,
    textAlign: 'center',
    fontWeight: '900',
  },
  playerName: {
    flex: 1,
    textAlign: 'left',
  },
  playerPoints: {
    minWidth: 80,
    textAlign: 'right',
    fontWeight: '900',
  },
  emptyLeaderboard: {
    textAlign: 'center',
    padding: 20,
  },
});
