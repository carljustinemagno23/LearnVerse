import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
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
import WORLDS from '../../data/source/worlds.json';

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
const GALAXIES: readonly { tier: Tier; name: string; color: string }[] = [
  { tier: 'Beginner', name: 'Spark Galaxy', color: theme.colors.mint },
  { tier: 'Intermediate', name: 'Comet Galaxy', color: theme.colors.lilac },
  { tier: 'Advanced', name: 'Nova Galaxy', color: theme.colors.pink },
];

export const LearningPathScreen: React.FC<LearningPathScreenProps> = ({ navigation, route }) => {
  const game = GRADE3_GAME_REGISTRY.find((item) => item.id === route.params?.gameId) ?? GRADE3_GAME_REGISTRY[0];
  const [data, setData] = useState<PathData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const [viewHeight, setViewHeight] = useState(0);
  const [selectedTier, setSelectedTier] = useState<Tier>('Beginner');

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
      setSelectedTier(progress.tier);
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
  const tierUnlocked = Boolean(data?.tiers.find((item) => item.tier === selectedTier)?.unlocked);
  const planetNames = data
    ? WORLDS.planets[String(data.grade) as '2' | '3'][game.id]
    : [];
  const nodes: MapNode[] = data
    ? Array.from({ length: LEVELS_PER_TIER }, (_, index) => {
        const level = index + 1;
        const state = data.levels[`${selectedTier}:${level}`];
        const completed = Boolean(state?.completed);
        const current = tierUnlocked && data.currentTier === selectedTier && data.currentLevel === level && !completed;
        const open = Boolean(state?.unlocked) && !completed && !current;
        const accuracy = state?.bestAccuracy ?? 0;
        const stars = accuracy >= 11 / 12 ? 3 : accuracy >= 10 / 12 ? 2 : completed ? 1 : 0;
        return {
          key: `${selectedTier}:${level}`,
          label: String(level),
          title: planetNames[level - 1] ?? `Planet ${level}`,
          state: completed ? 'done' : current ? 'current' : open ? 'open' : 'locked',
          sub: completed ? `★`.repeat(stars) : open ? 'Open' : undefined,
        } as MapNode;
      })
    : [];

  const currentNode = nodes.find((n) => n.state === 'current');
  const handleFocusY = useCallback((y: number) => {
    scrollRef.current?.scrollTo({ y: Math.max(0, y - viewHeight / 2), animated: false });
  }, [viewHeight]);

  const playLevel = (tier: Tier, level: number) => navigation.navigate('Instruction', {
    gameId: game.id,
    tier,
    level,
  });
  const playCurrent = () => playLevel(selectedTier, data?.currentLevel ?? 1);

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
          <View style={styles.galaxyTabs}>
            {GALAXIES.map((galaxy) => {
              const unlocked = Boolean(data.tiers.find((item) => item.tier === galaxy.tier)?.unlocked);
              return (
                <Pressable
                  key={galaxy.tier}
                  onPress={() => unlocked && setSelectedTier(galaxy.tier)}
                  disabled={!unlocked}
                  style={[
                    styles.galaxyTab,
                    { backgroundColor: galaxy.color },
                    selectedTier === galaxy.tier && styles.galaxyTabSelected,
                    !unlocked && styles.galaxyTabLocked,
                  ]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: selectedTier === galaxy.tier, disabled: !unlocked }}
                  accessibilityLabel={unlocked ? galaxy.name : `${galaxy.name}, locked`}
                >
                  <CartoonText size={12} color={theme.colors.ink} mode="simple" numberOfLines={1}>{galaxy.name.replace(' Galaxy', '')}</CartoonText>
                </Pressable>
              );
            })}
          </View>
          <CartoonText size={17} color={GALAXIES.find((item) => item.tier === selectedTier)?.color ?? theme.colors.text} mode="outline" style={styles.galaxyTitle}>
            {GALAXIES.find((item) => item.tier === selectedTier)?.name ?? 'Spark Galaxy'}
          </CartoonText>
          <ScrollView
            ref={scrollRef}
            style={styles.scroll}
            showsVerticalScrollIndicator={false}
            onLayout={(e) => setViewHeight(e.nativeEvent.layout.height)}
          >
            <PathMap nodes={nodes} mapTheme={game.id === 'sentence_builder' ? 'rocket' : game.id === 'spell_it' ? 'alien' : game.id === 'boss_battle' ? 'blackhole' : 'planet'} onPressNode={(node) => {
              if (node.state === 'locked' || node.state === 'done') return;
              playLevel(selectedTier, Number(node.label));
            }} onFocusY={handleFocusY} />
          </ScrollView>
          {currentNode ? (
            <View style={styles.cta}>
              <GameButton label={`Play ${selectedTier} level ${currentNode.label}`} variant="orange" height={60} textSize={18} onPress={() => playLevel(selectedTier, Number(currentNode.label))} uppercase={false} />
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
  galaxyTabs: { width: '100%', flexDirection: 'row', gap: 8, paddingTop: 4 },
  galaxyTab: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 3, borderColor: theme.colors.ink },
  galaxyTabSelected: { borderColor: theme.colors.yellow, borderBottomWidth: 7 },
  galaxyTabLocked: { opacity: 0.55 },
  galaxyTitle: { width: '100%', textAlign: 'center', marginVertical: 6 },
  scroll: { flex: 1, width: '100%' },
  cta: { width: '100%', paddingTop: 10, paddingBottom: 14 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, width: '100%' },
  centerText: { textAlign: 'center', lineHeight: 22 },
});
