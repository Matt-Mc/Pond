import React, { useState } from 'react';
import { A } from '@expo/html-elements';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import FloatingLogoMark from '../components/FloatingLogoMark';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import appConfig from '../../app.json';

function CatchUpExample() {
  const { palette } = usePondTheme();
  const [caughtUp, setCaughtUp] = useState(false);

  return (
    <View style={[styles.example, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View style={[styles.exampleHeader, { backgroundColor: palette.surfaceMuted }]}>
        <Text role="heading" aria-level={2} style={[styles.exampleTitle, { color: palette.text }]}>A sample catch-up</Text>
        <FloatingLogoMark size={66} />
      </View>
      <View style={styles.thread}>
        <Text style={[styles.name, { color: palette.text }]}>Maya <Text style={[styles.meta, { color: palette.subtext }]}> ·  Saturday morning</Text></Text>
        <Text style={[styles.update, { color: palette.text }]}>Dad finally wrote down his pancake recipe. The first instruction is “use the blue mug.”</Text>
        <View style={[styles.reply, { borderColor: palette.accentSubtle }]}>
          <Text style={[styles.name, { color: palette.text }]}>Jules</Text>
          <Text style={[styles.replyBody, { color: palette.textSoft }]}>Please tell me you still have the mug.</Text>
        </View>
      </View>
      <View style={[styles.exampleEnd, { borderColor: palette.border }]}>
        {caughtUp ? (
          <Text accessibilityRole="alert" style={[styles.label, { color: palette.accent }]}>✓  You’re all caught up.</Text>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => setCaughtUp(true)}
            style={({ pressed }) => [styles.outline, { borderColor: palette.accent, opacity: pressed ? 0.7 : 1 }]}>
            <Text style={[styles.label, { color: palette.accent }]}>Mark caught up</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export default function LandingScreen({ navigation }: ScreenProps<'Landing'>) {
  const { width } = useWindowDimensions();
  const stacked = width < 820;
  const { palette } = usePondTheme();
  const authLink = (mode: 'signup' | 'login') => Platform.OS === 'web'
    ? { href: mode === 'signup' ? '/signup' : '/login' }
    : { onPress: () => navigation.push('Login', { mode }) };

  return (
    <PondScreen variant="hero">
      <PondScrollView style={{ flex: 1 }} contentContainerStyle={styles.page}>
        <View style={[styles.wrap, { paddingHorizontal: width < 600 ? 22 : 44 }]}>
          <View style={styles.header}>
            <View style={[styles.headerPill, { backgroundColor: palette.surface }]}>
              <Text accessibilityLabel="Pond" style={[styles.wordmark, { color: palette.text }]}>pond.</Text>
            </View>
            <Pressable accessibilityRole="link" {...authLink('login')} className="web:focus-visible:outline-offset-[-4px]"
              style={[styles.textLink, styles.headerPill, { backgroundColor: palette.surface }]}>
              <Text style={[styles.label, { color: palette.accent }]}>Log in</Text>
            </Pressable>
          </View>
          <View style={[styles.main, stacked ? styles.stacked : styles.columns]}>
            <View style={[styles.intro, !stacked && styles.column, { backgroundColor: palette.surface }]}>
              <View role="heading" aria-level={1}>
                <Text style={[styles.title, { color: palette.text, fontSize: stacked ? 42 : 54 }]}>Take it slow</Text>
                <Text style={[styles.title, { color: palette.accent, fontSize: stacked ? 42 : 54 }]}>Stay close.</Text>
              </View>
              <Text style={[styles.description, { color: palette.textSoft }]}>
                {appConfig.expo.web.description}
              </Text>
              <Pressable accessibilityRole="link" {...authLink('signup')}
                style={({ pressed }) => [styles.signup, { backgroundColor: pressed ? palette.actionHover : palette.action }]}>
                <Text style={[styles.label, { color: palette.onAccent }]}>Create an account</Text>
              </Pressable>
            </View>
            <View style={[styles.preview, !stacked && styles.column]}><CatchUpExample /></View>
          </View>
          <View style={[styles.footer, { backgroundColor: palette.surface }]}>
            <Text style={[styles.meta, { color: palette.subtext }]}>© {new Date().getFullYear()} Pond</Text>
            <View style={styles.footerLinks}>
              {Platform.OS === 'web' && (
                <View style={styles.textLink}>
                  <A href="/slow-social-media.html" style={[styles.meta, { color: palette.textSoft }]}>What is slow social media?</A>
                </View>
              )}
              <Pressable accessibilityRole="button" onPress={() => navigation.navigate('PrivacyPolicy')} style={styles.textLink}>
                <Text style={[styles.meta, { color: palette.textSoft }]}>Privacy Policy</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => navigation.navigate('TermsOfUse')} style={styles.textLink}>
                <Text style={[styles.meta, { color: palette.textSoft }]}>Terms of Use</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </PondScrollView>
    </PondScreen>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1 },
  wrap: { flexGrow: 1, width: '100%', maxWidth: 1180, alignSelf: 'center' },
  header: { minHeight: 78, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerPill: { borderRadius: 999, paddingHorizontal: 16, minHeight: 44, justifyContent: 'center' },
  wordmark: { fontFamily: 'Manrope_700Bold', fontSize: 32, letterSpacing: -2 },
  main: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  columns: { flexDirection: 'row', gap: 58, paddingVertical: 60 },
  stacked: { gap: 32, paddingVertical: 36 },
  column: { flex: 1, minWidth: 0 },
  intro: { width: '100%', maxWidth: 480, alignItems: 'flex-start', borderRadius: 22, padding: 22 },
  title: { fontFamily: 'Merriweather_400Regular', letterSpacing: -1.8 },
  description: { fontFamily: 'Manrope_400Regular', fontSize: 17, lineHeight: 28, marginTop: 18, maxWidth: 390 },
  signup: { minHeight: 50, paddingHorizontal: 26, paddingVertical: 13, borderRadius: 25, justifyContent: 'center', marginTop: 24 },
  label: { fontFamily: 'Manrope_700Bold', fontSize: 15, lineHeight: 22 },
  preview: { width: '100%', maxWidth: 480 },
  example: { borderWidth: 1, borderRadius: 22, overflow: 'hidden' },
  exampleHeader: { paddingHorizontal: 22, paddingVertical: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  exampleTitle: { fontFamily: 'Merriweather_400Regular', fontSize: 19, flexShrink: 1 },
  thread: { padding: 24 },
  name: { fontFamily: 'Manrope_700Bold', fontSize: 14, lineHeight: 22 },
  meta: { fontFamily: 'Manrope_400Regular', fontSize: 12, lineHeight: 20 },
  update: { fontFamily: 'Merriweather_400Regular', fontSize: 19, lineHeight: 30, marginTop: 9 },
  reply: { marginTop: 18, borderLeftWidth: 2, paddingLeft: 15 },
  replyBody: { fontFamily: 'Manrope_400Regular', fontSize: 15, lineHeight: 23, marginTop: 2 },
  exampleEnd: { marginHorizontal: 24, minHeight: 76, paddingVertical: 12, borderTopWidth: 1, alignItems: 'flex-start', justifyContent: 'center' },
  outline: { minHeight: 44, paddingHorizontal: 17, justifyContent: 'center', borderRadius: 22, borderWidth: 1 },
  footer: { minHeight: 76, borderRadius: 22, marginBottom: 16, paddingVertical: 10, paddingHorizontal: 16, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 },
  footerLinks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18 },
  textLink: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
});
