import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { CartoonText } from '../components/CartoonText';
import { IconTile } from '../components/IconTile';
import { MapNode, PathMap } from '../components/PathMap';
import { GRADE3_GAME_REGISTRY } from '../games/registry';
import { getPlayer } from '../db/repositories';
import {
  getLevelProgressMap,
  getTierStates,
  LevelState,
  loadProgress,
  TierState,
} from '../progression/repository';
import { Tier, TIERS } from '../progression/types';
import { theme } from '../theme';

interface LearningPathScreenProps {
  navigation: any;
  route: any;
}

type PathData = {
  grade: number;
  currentTier: Tier;
  currentLevel: number;
  levels: Record<string, LevelState>;
  tiers: TierState[];
};

const LEVELS_PER_TIER = 10;

export const LearningPathScreen: React.FC<LearningPathScreenProps> = ({ navigation, route }) => {
  const game = GRADE3_GAME_REGISTRY.find((item) => item.id === route.params?.gameId) ?? GRADE3_GAME_REGISTRY[0];
  const [data, setData] = useState<PathData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const [viewHeight, setViewHeight] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [player, progress, tiers] = await Promise.all([
        getPlayer(),
        loadProgress(game.id),
        getTierStates(game.id),
      ]);
      const levelMaps = await Promise.all(TIERS.map((tier) => getLevelProgressMap(game.id, tier)));
      const mergedLevels = Object.fromEntries(
        TIERS.flatMap((tier, index) => Object.entries(levelMaps[index]).map(([level, state]) => [`${tier}:${level}`, state]))
      ) as Record<string, LevelState>;
      setData({
        grade: player?.grade_level ?? 3,
        currentTier: progress.tier,
        currentLevel: progress.level,
        levels: mergedLevels,
        tiers,
      });
    } catch (error) {
      console.error('Unable to load the learning path:', error);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [game.id]);

  useEffect(() => {
    void load();
    const unsubscribe = navigation.addListener('focus', () => { void load(); });
    return unsubscribe;
  }, [load, navigation]);

  // Beginner level 1 is at the bottom of the map and Advanced level 10 at the top.
  const nodes: MapNode[] = data
    ? TIERS.flatMap((tier) => {
        const tierUnlocked = Boolean(data.tiers.find((item) => item.tier === tier)?.unlocked);
        return Array.from({ length: LEVELS_PER_TIER }, (_, index) => {
          const level = index + 1;
          const state = data.levels[`${tier}:${level}`];
          const completed = Boolean(state?.completed);
          const current = tierUnlocked && data.currentTier === tier && data.currentLevel === level && !completed;
          const accuracy = state?.bestAccuracy ?? 0;
          const stars = Math.max(1, Math.round(accuracy * 5));
          return {
            key: `${tier}:${level}`,
            label: String(level),
            state: completed ? 'done' : current ? 'current' : 'locked',
            sub: completed ? '★'.repeat(stars) : undefined,
            zone: level === 1 ? tier : undefined,
          } as MapNode;
        });
      })
    : [];

  const currentNode = nodes.find((n) => n.state === 'current');
  const handleFocusY = useCallback((y: number) => {
    scrollRef.current?.scrollTo({ y: Math.max(0, y - viewHeight / 2), animated: false });
  }, [viewHeight]);

  const playCurrent = () => navigation.navigate('Instruction', { gameId: game.id });

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <IconTile icon="back" size={48} onPress={() => navigation.goBack()} accessibilityLabel="Back" />
        <CartoonText size={22} color={theme.colors.rewardStar} mode="outline" numberOfLines={1} style={styles.title}>{game.title}</CartoonText>
        {data ? <CartoonText size={14} color={theme.colors.text} mode="outline">{`Grade ${data.grade}`}</CartoonText> : <View style={{ width: 48 }} />}
      </View>

      {loading ? (
        <View style={styles.centered}><ActivityIndicator color={theme.colors.rewardStar} size="large" /></View>
      ) : loadError || !data ? (
        <View style={styles.centered}>
          <CartoonText size={16} color={theme.colors.text} mode="outline" style={styles.centerText}>
            We could not load this learning path. Please try again.
          </CartoonText>
          <GameButton label="Try again" variant="yellow" onPress={() => void load()} height={48} width="60%" />
        </View>
      ) : (
        <>
          <ScrollView
            ref={scrollRef}
            style={styles.scroll}
            showsVerticalScrollIndicator={false}
            onLayout={(e) => setViewHeight(e.nativeEvent.layout.height)}
          >
            <PathMap nodes={nodes} onPressNode={playCurrent} onFocusY={handleFocusY} />
          </ScrollView>
          {currentNode ? (
            <View style={styles.cta}>
              <GameButton label={`Play ${data.currentTier} level ${data.currentLevel}`} variant="orange" height={60} textSize={18} onPress={playCurrent} uppercase={false} />
            </View>
          ) : null}
        </>
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56, width: '100%', gap: 8 },
  title: { flex: 1, textAlign: 'center' },
  scroll: { flex: 1, width: '100%' },
  cta: { width: '100%', paddingTop: 10, paddingBottom: 14 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, width: '100%' },
  centerText: { textAlign: 'center', lineHeight: 22 },
});
