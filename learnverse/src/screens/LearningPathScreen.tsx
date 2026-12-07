import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { CartoonText } from '../components/CartoonText';
import { IconTile } from '../components/IconTile';
import { findGame } from '../games/registry';
import { getPlayer } from '../db/repositories';
import {
  getLevelProgressMap,
  getLevelStageReach,
  getTierStates,
  LevelState,
  loadProgress,
  TierState,
} from '../progression/repository';
import { STAGES, STAGE_LABELS, Stage, Tier, TIERS } from '../progression/types';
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
  /** Stages already reached inside each `tier:level` cell. */
  reach: Record<string, Stage[]>;
  tiers: TierState[];
};

type LevelStatus = 'done' | 'play' | 'locked';

const LEVELS_PER_TIER = 10;
const TIER_TABS: readonly { tier: Tier; color: string }[] = [
  { tier: 'Beginner', color: theme.colors.mint },
  { tier: 'Intermediate', color: theme.colors.lilac },
  { tier: 'Advanced', color: theme.colors.pink },
];
const PIP_COLORS: readonly string[] = [
  theme.colors.mint,
  theme.colors.yellow,
  theme.colors.settingsSecondary,
];

interface LevelCardProps {
  level: number;
  planetName: string;
  status: LevelStatus;
  reached: Stage[];
  onPress: () => void;
}

const LevelCard: React.FC<LevelCardProps> = ({ level, planetName, status, reached, onPress }) => {
  const label = status === 'done' ? 'Done' : status === 'play' ? 'PLAY' : 'Locked';
  const locked = status === 'locked';
  return (
    <Pressable
      onPress={onPress}
      disabled={status !== 'play'}
      style={({ pressed }) => [
        styles.card,
        status === 'done' && styles.cardDone,
        status === 'play' && styles.cardPlay,
        locked && styles.cardLocked,
        pressed && styles.cardPressed,
      ]}
      accessibilityRole="button"
      accessibilityState={{ disabled: status !== 'play' }}
      accessibilityLabel={`Level ${level}, ${planetName}, ${label}`}
    >
      <View style={styles.cardTop}>
        <View style={[styles.numberCircle, locked && styles.numberCircleLocked]}>
          <CartoonText size={20} color={theme.colors.ink} mode="simple">{String(level)}</CartoonText>
        </View>
        <CartoonText
          size={status === 'play' ? 16 : 14}
          color={locked ? theme.colors.cream : theme.colors.ink}
          mode="simple"
          numberOfLines={1}
        >
          {label}
        </CartoonText>
      </View>
      <View style={styles.pipRow}>
        {STAGES.map((stage, index) => {
          const filled = reached.includes(stage);
          return (
            <View
              key={stage}
              style={[
                styles.pip,
                filled ? { backgroundColor: PIP_COLORS[index] } : styles.pipOff,
                locked && !filled && styles.pipOffLocked,
              ]}
            />
          );
        })}
      </View>
    </Pressable>
  );
};

export const LearningPathScreen: React.FC<LearningPathScreenProps> = ({ navigation, route }) => {
  const game = findGame(route.params?.gameId);
  const [data, setData] = useState<PathData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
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
      const [levelMaps, reachMaps] = await Promise.all([
        Promise.all(TIERS.map((tier) => getLevelProgressMap(game.id, tier))),
        Promise.all(TIERS.map((tier) => getLevelStageReach(game.id, tier))),
      ]);
      const mergedLevels: Record<string, LevelState> = {};
      const mergedReach: Record<string, Stage[]> = {};
      TIERS.forEach((tier, index) => {
        for (const [level, state] of Object.entries(levelMaps[index])) {
          mergedLevels[`${tier}:${level}`] = state;
        }
        for (const [level, stages] of Object.entries(reachMaps[index])) {
          mergedReach[`${tier}:${level}`] = stages;
        }
      });
      setData({
        grade: player?.grade_level ?? 3,
        currentTier: progress.tier,
        currentLevel: progress.level,
        levels: mergedLevels,
        reach: mergedReach,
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

  const tierUnlocked = Boolean(data?.tiers.find((item) => item.tier === selectedTier)?.unlocked);
  const planetNames = data
    ? (WORLDS.planets[String(data.grade) as '2' | '3'] as Record<string, string[] | undefined>)[game.id] ?? []
    : [];

  const playLevel = (level: number) => navigation.navigate('Instruction', {
    gameId: game.id,
    tier: selectedTier,
    level,
  });

  const levelCards = Array.from({ length: LEVELS_PER_TIER }, (_, index) => {
    const level = index + 1;
    const cell = data?.levels[`${selectedTier}:${level}`];
    const completed = Boolean(cell?.completed);
    const isCurrent = Boolean(data) && tierUnlocked
      && data?.currentTier === selectedTier
      && data?.currentLevel === level;
    const previousDone = level === 1 || Boolean(data?.levels[`${selectedTier}:${level - 1}`]?.completed);
    const playable = tierUnlocked && !completed && (isCurrent || (Boolean(cell?.unlocked) && previousDone));
    const status: LevelStatus = completed ? 'done' : playable ? 'play' : 'locked';
    return {
      level,
      planetName: planetNames[level - 1] ?? `Planet ${level}`,
      status,
      reached: data?.reach[`${selectedTier}:${level}`] ?? [],
    };
  });
  const rows: (typeof levelCards)[] = [];
  for (let index = 0; index < levelCards.length; index += 2) {
    rows.push(levelCards.slice(index, index + 2));
  }

  const completedInTier = (tier: Tier) => {
    if (!data) return 0;
    return Array.from({ length: LEVELS_PER_TIER }, (_, index) => data.levels[`${tier}:${index + 1}`]?.completed)
      .filter(Boolean).length;
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <IconTile icon="back" size={48} onPress={() => navigation.goBack()} accessibilityLabel="Back" />
        <View style={styles.titlePill}>
          <CartoonText size={20} color={theme.colors.ink} mode="outline" numberOfLines={1} style={styles.title}>
            {game.title}
          </CartoonText>
        </View>
        {data ? (
          <CartoonText size={15} color={theme.colors.settingsSecondary} mode="outline">{`Grade ${data.grade}`}</CartoonText>
        ) : <View style={{ width: 48 }} />}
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
          <View style={styles.tierTabs}>
            {TIER_TABS.map(({ tier, color }) => {
              const unlocked = Boolean(data.tiers.find((item) => item.tier === tier)?.unlocked);
              const selected = selectedTier === tier;
              const completed = completedInTier(tier);
              return (
                <Pressable
                  key={tier}
                  onPress={() => unlocked && setSelectedTier(tier)}
                  disabled={!unlocked}
                  style={[
                    styles.tierTab,
                    { backgroundColor: unlocked ? color : theme.colors.locked },
                    selected && styles.tierTabSelected,
                  ]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected, disabled: !unlocked }}
                  accessibilityLabel={unlocked
                    ? `${tier}, ${completed} of ${LEVELS_PER_TIER} levels done`
                    : `${tier}, locked`}
                >
                  <CartoonText size={13} color={theme.colors.ink} mode="simple" numberOfLines={1}>
                    {unlocked ? tier : `🔒 ${tier}`}
                  </CartoonText>
                  <CartoonText size={11} color={unlocked ? theme.colors.ink : theme.colors.cream} mode="simple">
                    {unlocked ? `${completed}/${LEVELS_PER_TIER}` : 'Locked'}
                  </CartoonText>
                </Pressable>
              );
            })}
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {rows.map((row) => (
              <View key={`row-${row[0]?.level ?? 0}`} style={styles.gridRow}>
                {row.map((card) => (
                  <LevelCard
                    key={card.level}
                    level={card.level}
                    planetName={card.planetName}
                    status={card.status}
                    reached={card.reached}
                    onPress={() => playLevel(card.level)}
                  />
                ))}
                {row.length === 1 ? <View style={styles.cardSpacer} /> : null}
              </View>
            ))}

            <View style={styles.infoCard}>
              <CartoonText size={17} color={theme.colors.ink} mode="simple" style={styles.infoTitle}>
                Inside every level: 12 rounds
              </CartoonText>
              <View style={styles.stageRow}>
                {STAGES.map((stage, index) => (
                  <React.Fragment key={stage}>
                    <View style={[styles.stageChip, { backgroundColor: PIP_COLORS[index] }]}>
                      <CartoonText size={13} color={theme.colors.ink} mode="simple">{STAGE_LABELS[stage]}</CartoonText>
                      <CartoonText size={10} color={theme.colors.ink} mode="simple">{`rounds ${index * 4 + 1}-${index * 4 + 4}`}</CartoonText>
                    </View>
                    {index < STAGES.length - 1 ? (
                      <CartoonText size={15} color={theme.colors.ink} mode="simple">→</CartoonText>
                    ) : null}
                  </React.Fragment>
                ))}
              </View>
              <CartoonText size={12} color={theme.colors.ink} mode="simple" style={styles.infoBody}>
                Right answer: bar goes up. Wrong: bar goes down. Pass at 9 of 12.
              </CartoonText>
            </View>

            {!tierUnlocked ? (
              <CartoonText size={13} color={theme.colors.text} mode="outline" style={styles.lockedNote}>
                Finish level 10 in the tier before this one to unlock it.
              </CartoonText>
            ) : null}
          </ScrollView>
        </>
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56, width: '100%', gap: 8 },
  titlePill: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 3,
    borderBottomWidth: 6,
    borderColor: theme.colors.ink,
    backgroundColor: theme.colors.yellow,
  },
  title: { textAlign: 'center' },
  tierTabs: { width: '100%', flexDirection: 'row', gap: 6, paddingTop: 8 },
  tierTab: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    paddingHorizontal: 4,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 3,
    borderBottomWidth: 6,
    borderColor: theme.colors.ink,
  },
  tierTabSelected: { borderColor: theme.colors.yellow },
  scroll: { flex: 1, width: '100%' },
  scrollContent: { paddingTop: 10, paddingBottom: 20, gap: 10 },
  gridRow: { flexDirection: 'row', gap: 10, width: '100%' },
  card: {
    flex: 1,
    minHeight: 104,
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
    borderRadius: 20,
    borderWidth: 3,
    borderBottomWidth: 6,
    borderColor: theme.colors.ink,
  },
  cardPressed: { transform: [{ translateY: 3 }], borderBottomWidth: 3, marginBottom: 3 },
  cardDone: { backgroundColor: theme.colors.mint },
  cardPlay: { backgroundColor: theme.colors.yellow },
  cardLocked: { backgroundColor: theme.colors.lockedDark },
  cardSpacer: { flex: 1 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  numberCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: theme.colors.ink,
    backgroundColor: theme.colors.white,
  },
  numberCircleLocked: { backgroundColor: theme.colors.panelInset },
  pipRow: { flexDirection: 'row', gap: 5 },
  pip: { flex: 1, height: 12, borderRadius: 5, borderWidth: 2, borderColor: theme.colors.ink },
  pipOff: { backgroundColor: theme.colors.ink, opacity: 0.25 },
  pipOffLocked: { backgroundColor: theme.colors.cream, opacity: 0.2 },
  infoCard: {
    width: '100%',
    gap: 10,
    padding: 14,
    marginTop: 4,
    borderRadius: 22,
    borderWidth: 3,
    borderBottomWidth: 6,
    borderColor: theme.colors.ink,
    backgroundColor: theme.colors.cream,
  },
  infoTitle: { textAlign: 'center' },
  stageRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  stageChip: {
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 3,
    borderColor: theme.colors.ink,
  },
  infoBody: { textAlign: 'center', lineHeight: 18 },
  lockedNote: { textAlign: 'center', marginTop: 4 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, width: '100%' },
  centerText: { textAlign: 'center', lineHeight: 22 },
});
