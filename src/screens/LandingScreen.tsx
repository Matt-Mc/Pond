import React from 'react';
import { Pressable, PressableStateCallbackType, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import PondScreen from '../components/PondScreen';
import FloatingLogoMark from '../components/FloatingLogoMark';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';

export default function LandingScreen({ navigation }: ScreenProps<'Landing'>) {
  const { width } = useWindowDimensions();
  const compact = width < 600;
  const { palette, motionScale } = usePondTheme();

  const goToLogin = () => {
    navigation.navigate('Login');
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/login');
    }
  };

  return (
    <PondScreen variant="quiet">
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.page, { backgroundColor: palette.page }]}
      >
        <View style={[styles.wrap, { paddingHorizontal: compact ? 24 : 48 }]}>
          <View style={styles.header}>
            <Text accessibilityLabel="Pond" style={[styles.wordmark, { color: palette.text }]}>pond.</Text>
            {!compact && (
              <Text style={[styles.small, { color: palette.subtext }]}>A slower kind of social.</Text>
            )}
          </View>

          <View style={[styles.main, { minHeight: compact ? 530 : 570 }]}>
            <Animated.View
              entering={motionScale ? FadeIn.duration(700) : undefined}
              style={styles.introduction}
            >
              <FloatingLogoMark size={compact ? 112 : 132} />
              <View style={styles.heading}>
                <Text
                  role="heading"
                  aria-level={1}
                  style={[styles.title, { color: palette.text, fontSize: compact ? 40 : 54, lineHeight: compact ? 56 : 73 }]}
                >
                  Take it slow
                </Text>
                <Text style={[styles.title, { color: palette.accent, fontSize: compact ? 40 : 54, lineHeight: compact ? 56 : 73 }]}>
                  Stay close.
                </Text>
              </View>
              <Text style={[styles.description, { color: palette.textSoft }]}>
                A quiet place to share everyday moments with the people who matter.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={goToLogin}
                style={({ hovered, pressed }: PressableStateCallbackType & { hovered?: boolean }) => [
                  styles.login,
                  { backgroundColor: hovered ? palette.actionHover : palette.action, opacity: pressed ? 0.75 : 1 },
                ]}
              >
                <Text style={[styles.loginLabel, { color: palette.onAccent }]}>Log in to Pond</Text>
              </Pressable>
              <Text style={[styles.note, { color: palette.subtext }]}>
                Five posts a day. A small circle of friends.
              </Text>
            </Animated.View>
          </View>

          <View style={[styles.footer, { flexDirection: compact ? 'column-reverse' : 'row', columnGap: 24 }]}>
            <Text style={[styles.small, { color: palette.subtext }]}>© {new Date().getFullYear()} Pond</Text>
            <View style={styles.footerLinks}>
              <Pressable accessibilityRole="button" onPress={() => navigation.navigate('PrivacyPolicy')} style={styles.footerLink}>
                <Text style={[styles.small, { color: palette.subtext }]}>Privacy Policy</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => navigation.navigate('TermsOfUse')} style={styles.footerLink}>
                <Text style={[styles.small, { color: palette.subtext }]}>Terms of Use</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </ScrollView>
    </PondScreen>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1 },
  wrap: { flexGrow: 1, width: '100%', maxWidth: 1216, alignSelf: 'center' },
  header: { minHeight: 88, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wordmark: { fontFamily: 'Manrope_600SemiBold', fontSize: 28, letterSpacing: -1.4 },
  small: { fontFamily: 'Manrope_400Regular', fontSize: 11, lineHeight: 20 },
  main: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 44 },
  introduction: { alignItems: 'center', width: '100%', maxWidth: 550 },
  heading: { marginTop: 28, alignItems: 'center' },
  title: { fontFamily: 'Merriweather_400Regular', letterSpacing: -1.5, textAlign: 'center' },
  description: { fontFamily: 'Manrope_400Regular', fontSize: 15, lineHeight: 27, textAlign: 'center', maxWidth: 350, marginTop: 21 },
  login: { minWidth: 184, minHeight: 50, paddingHorizontal: 30, paddingVertical: 14, borderRadius: 25, alignItems: 'center', justifyContent: 'center', marginTop: 29 },
  loginLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, lineHeight: 22 },
  note: { fontFamily: 'Manrope_400Regular', fontSize: 11, lineHeight: 21, marginTop: 19, textAlign: 'center' },
  footer: { minHeight: 84, paddingBottom: 18, alignItems: 'center', justifyContent: 'space-between' },
  footerLinks: { flexDirection: 'row', gap: 25, flexWrap: 'wrap', justifyContent: 'center' },
  footerLink: { minHeight: 44, justifyContent: 'center' },
});
