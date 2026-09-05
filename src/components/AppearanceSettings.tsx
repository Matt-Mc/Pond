import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { Atmosphere, Lighting } from '../lib/theme/appearance';

const lightingOptions: { value: Lighting; label: string; color: string }[] = [
  { value: 'automatic', label: 'Automatic', color: '#A6BBA0' },
  { value: 'day', label: 'Day', color: '#F5DFAC' },
  { value: 'dawn', label: 'Dawn', color: '#BDD8D1' },
  { value: 'dusk', label: 'Dusk', color: '#DDAF91' },
  { value: 'night', label: 'Night', color: '#244A51' },
];
const atmospheres: { value: Atmosphere; label: string; detail: string }[] = [
  { value: 'full', label: 'Full', detail: 'Water, light & gentle life' },
  { value: 'gentle', label: 'Gentle', detail: 'A little less movement' },
  { value: 'still', label: 'Still', detail: 'A peaceful, static scene' },
];
export default function AppearanceSettings() {
  const { palette: p, appearance, setAppearance, reducedMotion, appearanceError } = usePondTheme();
  return <View style={{ marginBottom: 32 }}>
    <Text className="text-2xl font-heading font-semibold text-pond-text mb-2">Appearance</Text>
    <Text className="text-pond-subtext font-body mb-5">Make yourself at home by the water.</Text>
    <View style={{ backgroundColor: p.surface, borderColor: p.border, borderWidth: 1, borderRadius: 24, padding: 24, gap: 20 }}>
      <View>
        <Text className="text-pond-text font-heading font-semibold mb-3">Lighting</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {lightingOptions.map(option => {
            const selected = appearance.lighting === option.value;
            return <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ checked: selected }}
              accessibilityLabel={option.label + ' lighting'} onPress={() => setAppearance({ lighting: option.value })}
              style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 14, gap: 8, flexDirection: 'row', alignItems: 'center',
                borderRadius: 16, borderWidth: selected ? 2 : 1, borderColor: selected ? p.accent : p.border,
                backgroundColor: selected || pressed ? p.surfaceMuted : p.surface })}>
              <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: option.color, borderWidth: 1, borderColor: p.border }} />
              <Text style={{ color: p.text, fontSize: 14, fontWeight: selected ? '700' : '400' }}>{option.label}{selected ? ' ✓' : ''}</Text>
            </Pressable>;
          })}
        </View>
        <Text className="text-pond-subtext text-sm mt-3">Automatic follows the time of day on this device.</Text>
      </View>
      <View style={{ height: 1, backgroundColor: p.borderLight }} />
      <View>
        <Text className="text-pond-text font-heading font-semibold mb-3">Atmosphere</Text>
        <View style={{ gap: 8 }}>
          {atmospheres.map(option => {
            const selected = appearance.atmosphere === option.value;
            return <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ checked: selected }}
              onPress={() => setAppearance({ atmosphere: option.value })} accessibilityLabel={option.label + ' atmosphere'}
              style={({ pressed }) => ({ minHeight: 60, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 16,
                backgroundColor: selected || pressed ? p.surfaceMuted : p.surface, borderWidth: 1,
                borderColor: selected ? p.accent : p.border, flexDirection: 'row', alignItems: 'center', gap: 12 })}>
              <View style={{ flex: 1 }}><Text style={{ color: p.text, fontWeight: '600', fontSize: 15 }}>{option.label}</Text>
                <Text style={{ color: p.subtext, fontSize: 13, marginTop: 3 }}>{option.detail}</Text></View>
              <Text style={{ color: p.accent, fontSize: 18 }}>{selected ? '●' : '○'}</Text>
            </Pressable>;
          })}
        </View>
      </View>
      <Text className="text-pond-subtext text-sm">{reducedMotion ? 'Your device requests reduced motion. Pond will stay still.' : 'Saved on this device. Changes appear immediately.'}</Text>
      {appearanceError && <Text accessibilityRole="alert" style={{ color: p.danger }}>{appearanceError}</Text>}
    </View>
  </View>;
}
