import React from 'react';
import { Image, Platform, Text, TouchableOpacity, View } from 'react-native';
import PondScreen, { PondScrollView } from './PondScreen';
import { LOGO_IMAGE } from '../constants/assets';
import FloatingLogoMark from './FloatingLogoMark';
import { usePondTheme } from '../lib/theme/PondThemeContext';

export default function PublicPageShell({
  title, onBack, children, variant = 'quiet',
}: { title: string; onBack: () => void; children: React.ReactNode; variant?: 'hero' | 'quiet' }) {
  const { palette } = usePondTheme();
  return (
    <PondScreen variant={variant} style={{ flex: 1, backgroundColor: palette.page }}>
      <PondScrollView
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: Platform.OS === 'web' ? 48 : 28, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ width: '100%', maxWidth: variant === 'hero' ? 540 : 900, alignSelf: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28, gap: 16 }}>
            <TouchableOpacity
              accessibilityRole="button" onPress={onBack} className="web:focus-visible:outline-offset-[-4px]"
              style={{ backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}
            >
              <Text style={{ color: palette.textSoft, fontSize: 14, fontWeight: '600' }}>Back</Text>
            </TouchableOpacity>
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: palette.surface, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
              <Image source={LOGO_IMAGE} style={{ width: 28, height: 28 }} resizeMode="contain" />
              <Text style={{ fontSize: 20, fontWeight: '600', color: palette.textSoft, marginLeft: 10, letterSpacing: 1 }}>pond</Text>
            </View>
          </View>
          <View style={{ alignItems: 'center', marginBottom: 20 }}>
            <FloatingLogoMark size={variant === 'hero' ? 130 : 90} />
          </View>
          <View style={{
            backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: 32,
            paddingHorizontal: 24, paddingVertical: 28, shadowColor: palette.accent,
            shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.08, shadowRadius: 24, elevation: 6,
          }}>
            <Text style={{ fontSize: 34, fontWeight: '700', color: palette.text, marginBottom: 18 }}>{title}</Text>
            {children}
          </View>
        </View>
      </PondScrollView>
    </PondScreen>
  );
}

export type LegalBlock = { h?: string; sub?: string; p?: string[]; list?: string[]; divider?: boolean; bold?: string };

export function LegalDocument({ title, updated, blocks, onBack }: { title: string; updated: string; blocks: LegalBlock[]; onBack: () => void }) {
  const { palette } = usePondTheme();
  return (
    <PublicPageShell title={title} onBack={onBack}>
      <View>
        <View style={{ alignSelf: 'flex-start', backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, marginBottom: 8 }}>
          <Text style={{ color: palette.textSoft, fontSize: 12, fontWeight: '600' }}>Last Updated: {updated}</Text>
        </View>
        {blocks.map((b, i) => (
          <View key={i}>
            {b.divider && <View className="border-t border-pond-sand/30 my-6" />}
            {b.h && <Text className="text-pond-text text-xl font-heading font-bold mt-6 mb-3">{b.h}</Text>}
            {b.sub && <Text className="text-pond-text text-base font-semibold mb-2">{b.sub}</Text>}
            {b.p?.map((t, j) => <Text key={j} className="text-pond-subtext text-base mb-4 leading-6">{t}</Text>)}
            {b.list?.map((t, j) => <Text key={j} className={`text-pond-subtext text-base ${j === b.list!.length - 1 ? 'mb-4' : 'mb-1'}`}>{t}</Text>)}
            {b.bold && <Text className="text-pond-text text-base font-bold mb-8">{b.bold}</Text>}
          </View>
        ))}
      </View>
    </PublicPageShell>
  );
}
