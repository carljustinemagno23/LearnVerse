import React, { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { ScreenContainer } from '../components/ScreenContainer';
import { CartoonText } from '../components/CartoonText';
import { LexiBubble } from '../components/Lexi';
import { getGameRegistry, MiniGameRegistryEntry } from '../games/registry';
import { getPlayer, getWalletPoints } from '../db/repositories';
import { playUiClick } from '../services/audio';
import { triggerLightImpact } from '../services/haptics';
import { chunkyButtonStyles, theme } from '../theme';

interface GameSelectScreenProps {
  navigation: any;
}

const CARD_HEIGHT = 84;
const BACK_SIZE = 52;

/** One card color per game, so reordering the list never changes a card color. */
const CARD_COLORS: Record<string, string> = {
  pick_it: theme.colors.mint,
  sentence_builder: theme.colors.yellow,
  spell_it: theme.colors.lilac,
  boss_battle: theme.colors.orange,
  star_catcher: theme.colors.pink,
  fix_the_robot: theme.colors.pink,
  word_twins: theme.colors.sky,
  punctuation_patrol: theme.colors.coral,
  letter_sound_match: theme.colors.sky,
  picture_pick: theme.colors.coral,
};

/** Boss Battle always sits at the bottom of Choose a Game. */
function orderGames(games: readonly MiniGameRegistryEntry[]): MiniGameRegistryEntry[] {
  return [
    ...games.filter((game) => game.id !== 'boss_battle'),
    ...games.filter((game) => game.id === 'boss_battle'),
  ];
}

const GAME_GLYPHS: Record<string, string> = {
  check: '✓',
  puzzle: '≡',
  letters: 'Aa',
  boss: '🛡',
  star: '★',
  twins: '⇄',
  punctuation: '?!',
  sound: '♪',
  picture: '🖼',
};

const STATUS_LABELS: Record<MiniGameRegistryEntry['status'], string> = {
  ready: 'Ready',
  coming_soon: 'Coming soon',
};

const BackButton: React.FC<{ onPress: () => void }> = ({ onPress }) => {
  const face = chunkyButtonStyles(theme.colors.purple, theme.radius.button);
  return (
    <Pressable
      onPressIn={() => {
        triggerLightImpact();
        void playUiClick();
      }}
      onPress={onPress}
      style={face.wrap}
      accessibilityRole="button"
      accessibilityLabel="Back"
    >
      {({ pressed }) => (
        <>
          <View pointerEvents="none" style={[face.shadow, { height: BACK_SIZE, width: BACK_SIZE }]} />
          <View style={[face.face, styles.backFace, pressed && styles.pressedCard]}>
            <CartoonText size={26} color={theme.colors.cream} mode="simple">‹</CartoonText>
          </View>
        </>
      )}
    </Pressable>
  );
};

const GameCard: React.FC<{
  game: MiniGameRegistryEntry;
  index: number;
  color: string;
  onPress: () => void;
}> = ({ game, index, color, onPress }) => {
  const face = chunkyButtonStyles(color, theme.radius.card);
  return (
    <Pressable
      onPressIn={() => {
        triggerLightImpact();
        void playUiClick();
      }}
      onPress={onPress}
      style={face.wrap}
      accessibilityRole="button"
      accessibilityLabel={`${game.title} game path`}
    >
      {({ pressed }) => (
        <>
          <View pointerEvents="none" style={[face.shadow, { height: CARD_HEIGHT }]} />
          <View style={[face.face, styles.card, pressed && styles.pressedCard]}>
            <View style={styles.iconTile}>
              <Text style={styles.iconGlyph}>{GAME_GLYPHS[game.icon] ?? '★'}</Text>
              <View style={styles.numberBadge}>
                <CartoonText size={12} color={theme.colors.white} mode="simple">{index + 1}</CartoonText>
              </View>
            </View>
            <View style={styles.cardText}>
              <CartoonText size={22} color={theme.colors.ink} mode="simple" numberOfLines={1} style={styles.cardTitle}>
                {game.title}
              </CartoonText>
              <CartoonText size={15} color={theme.colors.ink} mode="simple">
                {STATUS_LABELS[game.status]}
              </CartoonText>
            </View>
            <View style={styles.arrowCircle}>
              <CartoonText size={24} color={theme.colors.cream} mode="simple">›</CartoonText>
            </View>
          </View>
        </>
      )}
    </Pressable>
  );
};

export const GameSelectScreen: React.FC<GameSelectScreenProps> = ({ navigation }) => {
  const [wallet, setWallet] = useState(0);
  const [grade, setGrade] = useState<2 | 3 | null>(null);
  const isFocused = useIsFocused();

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [points, player] = await Promise.all([getWalletPoints(), getPlayer()]);
        if (!active) return;
        setWallet(points);
        setGrade(player?.grade_level === 2 ? 2 : player?.grade_level === 3 ? 3 : null);
      } catch (error) {
        console.error('Unable to load points on game select:', error);
      }
    };
    const unsubscribe = navigation.addListener('focus', () => { void load(); });
    if (navigation.isFocused()) void load();
    return () => {
      active = false;
      unsubscribe();
    };
  }, [navigation]);

  useEffect(() => {
    if (!isFocused) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (navigation.canGoBack()) navigation.popTo('Home');
      else navigation.navigate('Home');
      return true;
    });
    return () => subscription.remove();
  }, [isFocused, navigation]);

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <BackButton onPress={() => navigation.popTo('Home')} />
        {grade ? (
          <View style={styles.gradePill}>
            <CartoonText size={18} color={theme.colors.ink} mode="simple">{`Grade ${grade}`}</CartoonText>
          </View>
        ) : (
          <View />
        )}
        <View style={styles.pointsPill}>
          <CartoonText size={18} color={theme.colors.orange} mode="simple">★</CartoonText>
          <CartoonText size={18} color={theme.colors.ink} mode="simple">{wallet.toLocaleString()}</CartoonText>
        </View>
      </View>

      <CartoonText size={40} color={theme.colors.cream} mode="outline" style={styles.title} numberOfLines={1}>
        Choose a Game
      </CartoonText>

      <View style={styles.lexiRow}>
        <LexiBubble pose="thinking" size={64} message="Choose a learning adventure!" textSize={18} />
      </View>

      {grade === null ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator color={theme.colors.cream} size="large" />
        </View>
      ) : (
        <View style={styles.cardColumn}>
          {orderGames(getGameRegistry(grade)).map((game, index) => (
            <GameCard
              key={game.id}
              game={game}
              index={index}
              color={CARD_COLORS[game.id] ?? theme.colors.pink}
              onPress={() => navigation.navigate('LearningPath', { gameId: game.id })}
            />
          ))}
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
    width: '100%',
    paddingTop: 8,
  },
  backFace: {
    width: BACK_SIZE,
    height: BACK_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradePill: {
    height: 44,
    minWidth: 118,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radius.pill,
    borderWidth: theme.borderWidth,
    borderColor: theme.colors.ink,
    backgroundColor: theme.colors.yellow,
  },
  pointsPill: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radius.pill,
    borderWidth: theme.borderWidth,
    borderColor: theme.colors.ink,
    backgroundColor: theme.colors.cream,
  },
  title: {
    width: '100%',
    textAlign: 'center',
    marginTop: 10,
  },
  lexiRow: {
    width: '100%',
    marginTop: 8,
    marginBottom: 12,
  },
  loadingRow: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardColumn: {
    width: '100%',
    gap: 12,
  },
  card: {
    height: CARD_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
  },
  pressedCard: {
    transform: [{ translateY: 4 }],
  },
  iconTile: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.cream,
  },
  iconGlyph: {
    fontSize: 22,
    color: theme.colors.ink,
    fontWeight: '700',
  },
  numberBadge: {
    position: 'absolute',
    top: -8,
    left: -8,
    minWidth: 26,
    height: 26,
    paddingHorizontal: 4,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.ink,
    borderWidth: 2,
    borderColor: theme.colors.cream,
  },
  cardText: {
    flex: 1,
    justifyContent: 'center',
  },
  cardTitle: {
    textAlign: 'left',
  },
  arrowCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.ink,
  },
});
