import React, { ReactNode } from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../theme';

interface ScreenContainerProps {
  children: ReactNode;
  style?: ViewStyle;
  contentStyle?: ViewStyle;
  scrollable?: boolean;
  keyboardAvoiding?: boolean;
  behavior?: 'padding' | 'height' | 'position';
}

export const ScreenContainer: React.FC<ScreenContainerProps> = ({
  children,
  style,
  contentStyle,
  scrollable = false,
  keyboardAvoiding = false,
  behavior = 'padding',
}) => {
  if (keyboardAvoiding) {
    return (
      <SafeAreaView style={[styles.safeArea, style]}>
        <KeyboardAvoidingView behavior={behavior} style={styles.keyboardAvoiding} keyboardVerticalOffset={0}>
          {scrollable ? (
            <ScrollView contentContainerStyle={[styles.scrollContent, contentStyle]} showsVerticalScrollIndicator={false}>
              {children}
            </ScrollView>
          ) : (
            <View style={[styles.content, contentStyle]}>{children}</View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safeArea, style]}>
      {scrollable ? (
        <ScrollView contentContainerStyle={[styles.scrollContent, contentStyle]} showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.content, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
};

import { KeyboardAvoidingView, ScrollView } from 'react-native';

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
    width: '100%',
  },
  keyboardAvoiding: {
    flex: 1,
    width: '100%',
  },
  content: {
    flex: 1,
    width: '100%',
    paddingHorizontal: theme.layout.horizontalPadding,
    maxWidth: theme.layout.maxContentWidth,
    alignSelf: 'center',
    overflow: 'hidden',
  },
  scrollContent: {
    flexGrow: 1,
    width: '100%',
    paddingHorizontal: theme.layout.horizontalPadding,
    maxWidth: theme.layout.maxContentWidth,
    alignSelf: 'center',
    paddingBottom: theme.layout.horizontalPadding + 24,
  },
});