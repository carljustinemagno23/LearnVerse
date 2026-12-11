import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import Svg, { Circle, Path } from 'react-native-svg';
import { ScreenContainer } from '../components/ScreenContainer';
import { CartoonText } from '../components/CartoonText';
import { Lexi } from '../components/Lexi';
import { getPlayer, getWalletPoints } from '../db/repositories';
import { getLearnerProgressSummary, LearnerProgressSummary } from '../progression/repository';
import { playUiClick } from '../services/audio';
import { triggerLightImpact } from '../services/haptics';
import { greetHome, stopNarrator } from '../services/speech';
import { chunkyButtonStyles, theme } from '../theme';

interface HomeScreenProps {
  navigation: any;
}

const STAT_HEIGHT = 78;
const TILE_HEIGHT = 108;
const STAR_PATH = 'M20 1 L25 14 L39 15 L28 24 L31 38 L20 30 L9 38 L12 24 L1 15 L15 14 Z';

/** One stat at the top: muted label over a bold ink value. */
const StatPill: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <View style={styles.statPill}>
    <CartoonText size={13} color={theme.colors.muted} mode="simple">{label}</CartoonText>
    <CartoonText size={26} color={theme.colors.ink} mode="simple">{value}</CartoonText>
  </View>
);

interface ChunkyButtonProps {
  label: string;
  color: string;
  height: number;
  textSize: number;
  onPress: () => void;
  icon?: string;
  textColor?: string;
  radius?: number;
  accessibilityLabel?: string;
}

/** 3px ink outline with a solid ink View behind it, 6px lower. */
const ChunkyButton: React.FC<ChunkyButtonProps> = ({
  label,
  color,
  height,
  textSize,
  onPress,
  icon,
  textColor = theme.colors.ink,
  radius = theme.radius.bigButton,
  accessibilityLabel,
}) => {
  const face = chunkyButtonStyles(color, radius);
  return (
    <Pressable
      onPressIn={() => {
        triggerLightImpact();
        void playUiClick();
      }}
      onPress={onPress}
      style={face.wrap}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
    >
      {({ pressed }) => (
        <>
          <View pointerEvents="none" style={[face.shadow, { height }]} />
          <View style={[face.face, styles.buttonFace, { height }, pressed && styles.pressedFace]}>
            {icon ? <Text style={styles.buttonIcon}>{icon}</Text> : null}
            <CartoonText size={textSize} color={textColor} mode="simple">{label}</CartoonText>
          </View>
        </>
      )}
    </Pressable>
  );
};

interface TileProps {
  label: string;
  icon: string;
  color: string;
  onPress: () => void;
}

/** Square shortcut: icon on top, label under it. */
const Tile: React.FC<TileProps> = ({ label, icon, color, onPress }) => {
  const face = chunkyButtonStyles(color, theme.radius.card);
  return (
    <Pressable
      onPressIn={() => {
        triggerLightImpact();
        void playUiClick();
      }}
      onPress={onPress}
      style={[face.wrap, styles.tile]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      {({ pressed }) => (
        <>
          <View pointerEvents="none" style={[face.shadow, { height: TILE_HEIGHT }]} />
          <View style={[face.face, styles.tileFace, pressed && styles.pressedFace]}>
            <Text style={styles.tileIcon}>{icon}</Text>
            <CartoonText size={13} color={theme.colors.ink} mode="simple" numberOfLines={2} style={styles.tileLabel}>{label}</CartoonText>
          </View>
        </>
      )}
    </Pressable>
  );
};

/** Decoration that stays in the screen margins, above the shared star field. */
const MarginStar: React.FC<{ x?: number; y?: number; right?: number; bottom?: number; size: number }> = ({
  x,
  y,
  right,
  bottom,
  size,
}) => (
  <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y, right, bottom, width: size + 5, height: size + 5 }}>
    <Svg width="100%" height="100%" viewBox="0 0 44 44">
      <Path d={STAR_PATH} transform="translate(3 4)" fill={theme.colors.orange} />
      <Path d={STAR_PATH} fill={theme.colors.yellow} stroke={theme.colors.ink} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  </View>
);

const MarginDot: React.FC<{ x?: number; right?: number; y?: number; bottom?: number }> = ({ x, right, y, bottom }) => (
  <View pointerEvents="none" style={{ position: 'absolute', left: x, right, top: y, bottom, width: 16, height: 18 }}>
    <Svg width="100%" height="100%" viewBox="0 0 16 18">
      <Circle cx={9} cy={10} r={6} fill={theme.colors.orange} />
      <Circle cx={7} cy={7} r={5.5} fill={theme.colors.yellow} stroke={theme.colors.ink} strokeWidth={1.5} />
    </Svg>
  </View>
);

export const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const isFocused = useIsFocused();
  const { height } = useWindowDimensions();
  const [nickname, setNickname] = useState('friend');
  const [grade, setGrade] = useState<number | null>(null);
  const [progress, setProgress] = useState<LearnerProgressSummary | null>(null);
  const [wallet, setWallet] = useState(0);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speakRequested = useRef(false);

  useEffect(() => {
    let active = true;
    const loadPlayer = async () => {
      try {
        const [player, summary, points] = await Promise.all([
          getPlayer(),
          getLearnerProgressSummary(),
          getWalletPoints(),
        ]);
        if (active) {
          if (player?.nickname) setNickname(player.nickname);
          setGrade(player?.grade_level ?? null);
          setProgress(summary);
          setWallet(points);
        }
      } catch (error) {
        console.error('Unable to load the player data:', error);
      }
    };
    void loadPlayer();
    const unsubscribe = navigation.addListener('focus', () => { void loadPlayer(); });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [navigation]);

  useEffect(() => {
    if (!isFocused) {
      if (idleTimer.current) {
        clearTimeout(idleTimer.current);
        idleTimer.current = null;
      }
      speakRequested.current = false;
      return undefined;
    }

    const speakPlay = async () => {
      if (speakRequested.current) return;
      speakRequested.current = true;
      await greetHome(false);
    };

    const resetIdleTimer = () => {
      if (idleTimer.current) {
        clearTimeout(idleTimer.current);
        idleTimer.current = null;
      }
      speakRequested.current = false;
      idleTimer.current = setTimeout(() => {
        if (isFocused) {
          void speakPlay();
        }
      }, 6000);
    };

    void speakPlay();
    resetIdleTimer();

    const unsubscribeFocus = navigation.addListener('focus', () => {
      void speakPlay();
      resetIdleTimer();
    });
    const unsubscribeBlur = navigation.addListener('blur', () => {
      if (idleTimer.current) {
        clearTimeout(idleTimer.current);
        idleTimer.current = null;
      }
      speakRequested.current = false;
    });

    return () => {
      if (idleTimer.current) {
        clearTimeout(idleTimer.current);
        idleTimer.current = null;
      }
      unsubscribeFocus();
      unsubscribeBlur();
      void stopNarrator();
    };
  }, [isFocused, navigation]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => subscription.remove();
  }, []);

  const resetIdle = useCallback(() => {
    if (!isFocused) return;
    if (idleTimer.current) {
      clearTimeout(idleTimer.current);
      idleTimer.current = null;
    }
    speakRequested.current = false;
    idleTimer.current = setTimeout(() => {
      if (isFocused) {
        void greetHome(false);
      }
    }, 6000);
  }, [isFocused]);

  const openGameMap = () => navigation.navigate('GameSelect');
  const lexiSize = height < 680 ? 120 : height < 780 ? 145 : 170;

  return (
    <ScreenContainer style={{ backgroundColor: 'transparent' }}>
      <View style={styles.stage}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <MarginDot x={-6} y={6} />
          <MarginStar right={-8} y={height * 0.13} size={20} />
          <MarginStar x={-12} y={height * 0.5} size={18} />
          <MarginStar right={-6} y={height * 0.57} size={16} />
          <MarginDot right={-4} bottom={28} />
          <MarginStar x={-10} bottom={10} size={22} />
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.content} onTouchStart={resetIdle}>
            {grade ? (
              <View style={styles.statRow}>
                <StatPill label="GRADE" value={String(grade)} />
                <StatPill label="LEVELS" value={String(progress?.completedLevels ?? 0)} />
                <StatPill label="POINTS" value={wallet.toLocaleString()} />
              </View>
            ) : null}

            <Lexi pose="hello" size={lexiSize} accessibilityLabel="Lexi the fox" />

            {grade ? (
              <View style={styles.titleBlock}>
                <CartoonText size={31} color={theme.colors.cream} mode="outline" style={styles.centerText}>
                  {`Welcome back, ${nickname}!`}
                </CartoonText>
                <CartoonText size={18} color={theme.colors.cream} mode="simple" style={styles.subtitle}>
                  Ready to learn more today?
                </CartoonText>
              </View>
            ) : (
              <CartoonText size={31} color={theme.colors.cream} mode="outline" style={styles.centerText}>
                Start your journey!
              </CartoonText>
            )}

            <ChunkyButton
              label="Choose a Game"
              icon="🚀"
              color={theme.colors.mint}
              height={84}
              textSize={30}
              onPress={openGameMap}
            />

            <View style={styles.tileRow}>
              <Tile
                label="Daily Chest"
                icon="🎁"
                color={theme.colors.yellow}
                onPress={() => navigation.navigate('DailyChest')}
              />
              <Tile
                label="Trophy Room"
                icon="🏆"
                color={theme.colors.orange}
                onPress={() => navigation.navigate('TrophyRoom')}
              />
              <Tile
                label="My Progress"
                icon="📈"
                color={theme.colors.lilac}
                onPress={() => navigation.navigate('Scoreboard')}
              />
              <Tile
                label="Hint Shop"
                icon="🛒"
                color={theme.colors.mint}
                onPress={() => navigation.navigate('HintShop')}
              />
            </View>

            <ChunkyButton
              label="Settings"
              icon="☀"
              color={theme.colors.purple}
              height={58}
              textSize={18}
              textColor={theme.colors.white}
              radius={theme.radius.pill}
              onPress={() => navigation.navigate('Settings')}
            />
          </View>
        </ScrollView>
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  stage: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
  },
  scroll: {
    flex: 1,
    width: '100%',
  },
  scrollContent: {
    flexGrow: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  content: {
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
    gap: 14,
    zIndex: 1,
  },
  statRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
  },
  statPill: {
    flex: 1,
    height: STAT_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 4,
    borderRadius: theme.radius.pill,
    borderWidth: theme.borderWidth,
    borderColor: theme.colors.ink,
    backgroundColor: theme.colors.cream,
  },
  titleBlock: {
    width: '100%',
    alignItems: 'center',
  },
  centerText: {
    textAlign: 'center',
  },
  subtitle: {
    textAlign: 'center',
    marginTop: 2,
  },
  buttonFace: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  buttonIcon: {
    fontSize: 26,
  },
  pressedFace: {
    transform: [{ translateY: 4 }],
  },
  tileRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
  },
  tile: {
    flex: 1,
  },
  tileFace: {
    height: TILE_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 6,
  },
  tileIcon: {
    fontSize: 30,
  },
  tileLabel: {
    textAlign: 'center',
  },
});
