import React, { useEffect, useState } from 'react';
import { StyleSheet, StatusBar, View } from 'react-native';
import { DefaultTheme, NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Fredoka_400Regular, Fredoka_500Medium, Fredoka_700Bold } from '@expo-google-fonts/fredoka';
import { getDatabase } from './src/db/sqlite';
import { getPlayer } from './src/db/repositories';
import { initAudioMode, startBackgroundMusic } from './src/services/audio';
import { brandAssets } from './src/assets/brandAssets';
import { BrandText as Text } from './src/components/BrandText';
import { CartoonFontProvider } from './src/components/CartoonText';
import { LaunchScreen } from './src/components/LaunchScreen';
import { GloveOverlay } from './src/components/GloveOverlay';
import { SpaceBackground, SpaceIntensity } from './src/components/SpaceBackground';
import { theme } from './src/theme';
import { useReduceMotion } from './src/hooks/useReduceMotion';
import { useShowGlove } from './src/hooks/useShowGlove';

import { HomeScreen } from './src/screens/HomeScreen';
import { HintShopScreen } from './src/screens/HintShopScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import { WelcomeScreen } from './src/screens/WelcomeScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { GameSelectScreen } from './src/screens/GameSelectScreen';
import { InstructionScreen } from './src/screens/InstructionScreen';
import { ScoreboardScreen } from './src/screens/ScoreboardScreen';
import { CreditsScreen } from './src/screens/CreditsScreen';
import { MistakeReviewScreen } from './src/screens/MistakeReviewScreen';
import { ProgressScreen } from './src/screens/ProgressScreen';
import { LearningPathScreen } from './src/screens/LearningPathScreen';
import { CelebrationScreen } from './src/screens/CelebrationScreen';
import { GameScreen } from './src/screens/GameScreen';
import { DailyChestScreen } from './src/screens/DailyChestScreen';
import { TrophyRoomScreen } from './src/screens/TrophyRoomScreen';
import { GRADE3_GAME_REGISTRY } from './src/games/registry';
import { seedGradeContent } from './src/data/seed';
import type { Tier } from './src/progression/types';

type RootStackParamList = {
  Welcome: { next?: 'Home' | 'Onboarding' } | undefined;
  Onboarding: undefined;
  Home: undefined;
  GameSelect: undefined;
  DailyChest: undefined;
  TrophyRoom: undefined;
  Instruction: undefined;
  HintShop: undefined;
  Settings: undefined;
  Credits: undefined;
  MistakeReview: undefined;
  Scoreboard: undefined;
  Progress: undefined;
  LearningPath: { gameId: string } | undefined;
  Celebration: { gameTitle?: string; level?: number; pointsAwarded?: number; message?: string; gameId?: string; tier?: Tier; nextTier?: Tier; nextLevel?: number; trophyIds?: string[] } | undefined;
  Game: { gameId: string; tier?: Tier; level?: number } | undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function App() {
  const [dbReady, setDbReady] = useState(false);
  const [launchDone, setLaunchDone] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [hasPlayer, setHasPlayer] = useState(false);
  const [activeRoute, setActiveRoute] = useState('Welcome');
  const reduceMotion = useReduceMotion();
  const showGlove = useShowGlove();
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const [fontsLoaded, fontError] = useFonts({
    Fredoka_400Regular,
    Fredoka_500Medium,
    Fredoka_700Bold,
  });
  const gameIds: string[] = GRADE3_GAME_REGISTRY.map((game) => game.id);
  const intensity: SpaceIntensity = activeRoute === 'Home'
    ? 'full'
    : gameIds.includes(activeRoute)
      ? 'game'
      : 'light';

  useEffect(() => {
    async function setup() {
      try {
        await getDatabase();
        const player = await getPlayer();
        if (player) {
          await seedGradeContent(player.grade_level);
          setHasPlayer(true);
        }
        setDbReady(true);
      } catch (err) {
        console.error('Failed to init SQLite:', err);
        setInitError(err instanceof Error ? err.message : String(err));
        setDbReady(true);
      }
    }
    setup();
  }, []);

  useEffect(() => {
    if (!launchDone) return;
    let active = true;
    void (async () => {
      try {
        await initAudioMode();
        if (active) await startBackgroundMusic();
      } catch (audioError) {
        console.warn('Audio unavailable, continuing without sound:', audioError);
      }
    })();
    return () => { active = false; };
  }, [launchDone]);

  return (
    <SafeAreaProvider>
      <GloveOverlay reduceMotion={reduceMotion} enabled={showGlove}>
      <View style={styles.root}>
        <StatusBar barStyle="light-content" backgroundColor={theme.bg} />
        {initError ? (
          <SafeAreaView style={styles.loadingContainer}>
            <Text style={styles.errorTitle}>LearnVerse could not start</Text>
            <Text style={styles.errorText}>
              Please close and reopen the app. Details: {initError}
            </Text>
          </SafeAreaView>
        ) : !launchDone ? (
          <LaunchScreen
            ready={dbReady && (fontsLoaded || Boolean(fontError))}
            reduceMotion={reduceMotion}
            onFinish={() => setLaunchDone(true)}
          />
        ) : (
          <CartoonFontProvider ready={fontsLoaded}>
            <View style={styles.navigationRoot}>
              <SpaceBackground intensity={intensity} reduceMotion={reduceMotion} />
              <NavigationContainer
                ref={navigationRef}
                onReady={() => setActiveRoute(navigationRef.getCurrentRoute()?.name ?? 'Welcome')}
                onStateChange={() => setActiveRoute(navigationRef.getCurrentRoute()?.name ?? 'Welcome')}
                theme={{
                  ...DefaultTheme,
                  dark: true,
                  colors: {
                    ...DefaultTheme.colors,
                    primary: theme.accent,
                    background: 'transparent',
                    card: 'transparent',
                    text: theme.cream,
                    border: 'transparent',
                    notification: theme.coral,
                  },
                }}
              >
                <Stack.Navigator initialRouteName="Welcome" screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }}>
                  <Stack.Screen
                    name="Welcome"
                    component={WelcomeScreen}
                    initialParams={{ next: hasPlayer ? 'Home' : 'Onboarding' }}
                  />
                  <Stack.Screen name="Onboarding" component={OnboardingScreen} />
                  <Stack.Screen name="Home" component={HomeScreen} />
                  <Stack.Screen name="GameSelect" component={GameSelectScreen} />
                  <Stack.Screen name="DailyChest" component={DailyChestScreen} />
                  <Stack.Screen name="TrophyRoom" component={TrophyRoomScreen} />
                  <Stack.Screen name="Instruction" component={InstructionScreen} />
                  <Stack.Screen name="Game" component={GameScreen} />
                  <Stack.Screen name="LearningPath" component={LearningPathScreen} />
                  <Stack.Screen name="HintShop" component={HintShopScreen} />
                  <Stack.Screen name="Settings" component={SettingsScreen} />
                  <Stack.Screen name="Credits" component={CreditsScreen} />
                  <Stack.Screen name="MistakeReview" component={MistakeReviewScreen} />
                  <Stack.Screen name="Scoreboard" component={ScoreboardScreen} />
                  <Stack.Screen name="Progress" component={ProgressScreen} />
                  <Stack.Screen name="Celebration" component={CelebrationScreen} />
                </Stack.Navigator>
              </NavigationContainer>
            </View>
          </CartoonFontProvider>
        )}
      </View>
      </GloveOverlay>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  navigationRoot: { flex: 1, backgroundColor: 'transparent' },
  loadingContainer: {
    flex: 1,
    backgroundColor: theme.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 24,
  },
  errorTitle: { fontSize: 20, fontWeight: '900', color: theme.coral },
  errorText: { maxWidth: 320, fontSize: 14, fontWeight: '600', color: theme.coral, textAlign: 'center' },
});
