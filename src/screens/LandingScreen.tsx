import React, { useState } from 'react';
import { A } from '@expo/html-elements';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import FloatingLogoMark from '../components/FloatingLogoMark';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import appConfig from '../../app.json';

export default function LandingScreen({ navigation }: ScreenProps<'Landing'>) {
  const { width } = useWindowDimensions();
  const stacked = width < 820;
  const { palette: p } = usePondTheme();
  const [caughtUp, setCaughtUp] = useState(false);
  const authLink = (mode: 'signup' | 'login') => Platform.OS === 'web'
    ? { href: mode === 'signup' ? '/signup' : '/login' }
    : { onPress: () => navigation.push('Login', { mode }) };

  return (
    <PondScreen variant="hero">
      <PondScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }}>
        <View style={[s.wrap, { paddingHorizontal: width < 600 ? 22 : 44 }]}>
          <View style={s.header}>
            <View style={[s.pill, { backgroundColor: p.surface }]}><Text accessibilityLabel="Pond" style={[s.wordmark, { color: p.text }]}>pond.</Text></View>
            <Pressable accessibilityRole="link" {...authLink('login')} className="web:focus-visible:outline-offset-[-4px]" style={[s.link, s.pill, { backgroundColor: p.surface }]}>
              <Text style={[s.label, { color: p.accent }]}>Log in</Text>
            </Pressable>
          </View>
          <View style={[s.main, stacked ? { gap: 32, paddingVertical: 36 } : { flexDirection: 'row', gap: 58, paddingVertical: 60 }]}>
            <View style={[s.intro, !stacked && s.col, { backgroundColor: p.surface }]}>
              <View role="heading" aria-level={1}>
                <Text style={[s.title, { color: p.text, fontSize: stacked ? 42 : 54 }]}>Take it slow</Text>
                <Text style={[s.title, { color: p.accent, fontSize: stacked ? 42 : 54 }]}>Stay close.</Text>
              </View>
              <Text style={[s.desc, { color: p.textSoft }]}>{appConfig.expo.web.description}</Text>
              <Pressable accessibilityRole="link" {...authLink('signup')} style={({ pressed }) => [s.signup, { backgroundColor: pressed ? p.actionHover : p.action }]}>
                <Text style={[s.label, { color: p.onAccent }]}>Create an account</Text>
              </Pressable>
            </View>
            <View style={[{ width: '100%', maxWidth: 480 }, !stacked && s.col]}>
              <View style={[s.example, { backgroundColor: p.surface, borderColor: p.border }]}>
                <View style={[s.exHead, { backgroundColor: p.surfaceMuted }]}>
                  <Text role="heading" aria-level={2} style={[s.exTitle, { color: p.text }]}>A sample catch-up</Text>
                  <FloatingLogoMark size={66} />
                </View>
                <View style={{ padding: 24 }}>
                  <Text style={[s.name, { color: p.text }]}>Maya <Text style={[s.meta, { color: p.subtext }]}> ·  Saturday morning</Text></Text>
                  <Text style={[s.update, { color: p.text }]}>Dad finally wrote down his pancake recipe. The first instruction is “use the blue mug.”</Text>
                  <View style={[s.reply, { borderColor: p.accentSubtle }]}>
                    <Text style={[s.name, { color: p.text }]}>Jules</Text>
                    <Text style={[s.replyBody, { color: p.textSoft }]}>Please tell me you still have the mug.</Text>
                  </View>
                </View>
                <View style={[s.exEnd, { borderColor: p.border }]}>
                  {caughtUp ? (
                    <Text accessibilityRole="alert" style={[s.label, { color: p.accent }]}>✓  You’re all caught up.</Text>
                  ) : (
                    <Pressable accessibilityRole="button" onPress={() => setCaughtUp(true)} style={({ pressed }) => [s.outline, { borderColor: p.accent, opacity: pressed ? 0.7 : 1 }]}>
                      <Text style={[s.label, { color: p.accent }]}>Mark caught up</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            </View>
          </View>
          <View style={[s.footer, { backgroundColor: p.surface }]}>
            <Text style={[s.meta, { color: p.subtext }]}>© {new Date().getFullYear()} Pond</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18 }}>
              {Platform.OS === 'web' && <View style={s.link}><A href="/slow-social-media.html" style={[s.meta, { color: p.textSoft }]}>What is slow social media?</A></View>}
              <Pressable accessibilityRole="button" onPress={() => navigation.navigate('PrivacyPolicy')} style={s.link}><Text style={[s.meta, { color: p.textSoft }]}>Privacy Policy</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={() => navigation.navigate('TermsOfUse')} style={s.link}><Text style={[s.meta, { color: p.textSoft }]}>Terms of Use</Text></Pressable>
            </View>
          </View>
        </View>
      </PondScrollView>
    </PondScreen>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, width: '100%', maxWidth: 1180, alignSelf: 'center' },
  header: { minHeight: 78, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pill: { borderRadius: 999, paddingHorizontal: 16, minHeight: 44, justifyContent: 'center' },
  wordmark: { fontFamily: 'Manrope_700Bold', fontSize: 32, letterSpacing: -2 },
  main: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  col: { flex: 1, minWidth: 0 },
  intro: { width: '100%', maxWidth: 480, alignItems: 'flex-start', borderRadius: 22, padding: 22 },
  title: { fontFamily: 'Merriweather_400Regular', letterSpacing: -1.8 },
  desc: { fontFamily: 'Manrope_400Regular', fontSize: 17, lineHeight: 28, marginTop: 18, maxWidth: 390 },
  signup: { minHeight: 50, paddingHorizontal: 26, paddingVertical: 13, borderRadius: 25, justifyContent: 'center', marginTop: 24 },
  label: { fontFamily: 'Manrope_700Bold', fontSize: 15, lineHeight: 22 },
  example: { borderWidth: 1, borderRadius: 22, overflow: 'hidden' },
  exHead: { paddingHorizontal: 22, paddingVertical: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  exTitle: { fontFamily: 'Merriweather_400Regular', fontSize: 19, flexShrink: 1 },
  name: { fontFamily: 'Manrope_700Bold', fontSize: 14, lineHeight: 22 },
  meta: { fontFamily: 'Manrope_400Regular', fontSize: 12, lineHeight: 20 },
  update: { fontFamily: 'Merriweather_400Regular', fontSize: 19, lineHeight: 30, marginTop: 9 },
  reply: { marginTop: 18, borderLeftWidth: 2, paddingLeft: 15 },
  replyBody: { fontFamily: 'Manrope_400Regular', fontSize: 15, lineHeight: 23, marginTop: 2 },
  exEnd: { marginHorizontal: 24, minHeight: 76, paddingVertical: 12, borderTopWidth: 1, alignItems: 'flex-start', justifyContent: 'center' },
  outline: { minHeight: 44, paddingHorizontal: 17, justifyContent: 'center', borderRadius: 22, borderWidth: 1 },
  footer: { minHeight: 76, borderRadius: 22, marginBottom: 16, paddingVertical: 10, paddingHorizontal: 16, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 },
  link: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
});
