import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, useWindowDimensions } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { Lexi } from '../components/Lexi';
import { brandAssets } from '../assets/brandAssets';
import { theme } from '../theme';
import { CartoonText } from '../components/CartoonText';

interface WelcomeScreenProps {
  navigation: any;
  route: any;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ navigation, route }) => {
  const progress = useRef(new Animated.Value(0)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(1)).current;
  const hasNavigated = useRef(false);
  const { width } = useWindowDimensions();
  const logoWidth = Math.min(width * 0.8, 420);

  useEffect(() => {
    const fadeIn = Animated.timing(logoOpacity, { toValue: 1, duration: 900, useNativeDriver: true });
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(logoScale, { toValue: 1.04, duration: 1300, useNativeDriver: true }),
        Animated.timing(logoScale, { toValue: 1, duration: 1300, useNativeDriver: true }),
      ])
    );
    const loading = Animated.timing(progress, {
      toValue: 1,
      duration: 2000,
      useNativeDriver: false,
    });
    fadeIn.start();
    pulse.start();
    loading.start(({ finished }) => {
      if (finished && !hasNavigated.current) {
        hasNavigated.current = true;
        navigation.replace(route.params?.next ?? 'Home');
      }
    });

    return () => {
      fadeIn.stop();
      pulse.stop();
      loading.stop();
    };
  }, [logoOpacity, logoScale, navigation, progress, route.params?.next]);

  return (
    <ScreenContainer>
      <View style={styles.content}>
        <Animated.Image
          source={brandAssets.fullLogo}
          style={{ width: logoWidth, height: logoWidth * 0.4, opacity: logoOpacity, transform: [{ scale: logoScale }] }}
          resizeMode="contain"
        />
        <View style={styles.track}>
          <Animated.View
            style={[
              styles.progress,
              { width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) },
            ]}
          />
        </View>
        <CartoonText size={13} color={theme.colors.text} mode="simple" style={styles.loading}>Loading</CartoonText>
        <View style={styles.lexi}>
          <Lexi pose="hello" size={96} />
        </View>
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  track: { width: 180, height: 8, backgroundColor: theme.colors.panelInset, borderRadius: 6, overflow: 'hidden', marginTop: 20 },
  progress: { height: '100%', backgroundColor: theme.colors.rewardStar },
  loading: { marginTop: 10 },
  lexi: { position: 'absolute', bottom: 18, right: 18 },
});