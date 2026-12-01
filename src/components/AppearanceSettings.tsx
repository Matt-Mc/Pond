import React, { useId } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import type { ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import type { Atmosphere, Lighting } from '../lib/theme/appearance';
import type { PondThemePalette } from '../lib/theme/pondTheme';
import { SKY_CATALOGUE } from '../lib/theme/skyCatalogue';
import type { SkyStops } from '../lib/theme/skyCatalogue';

const atmospheres: { value: Atmosphere; label: string; detail: string }[] = [
  { value: 'full', label: 'Full', detail: 'Water, light & gentle life' },
  { value: 'gentle', label: 'Gentle', detail: 'A little less movement' },
  { value: 'still', label: 'Still', detail: 'A peaceful, static scene' },
];

const positions = ['0%', '33%', '67%', '100%'];
const skyGradient = (stops: SkyStops) => stops.map((colour, index) => colour + ' ' + positions[index]).join(', ');

function NativeSwatch({ stops }: { stops: SkyStops }) {
  return <View importantForAccessibility="no-hide-descendants" style={{ height: 25, borderRadius: 5, overflow: 'hidden' }}>
    <Svg width="100%" height="100%">
      <Defs><LinearGradient id="swatch" x1="0%" y1="0%" x2="0%" y2="100%">
        {stops.map((colour, index) => <Stop key={positions[index]} offset={positions[index]} stopColor={colour} />)}
      </LinearGradient></Defs>
      <Rect width="100%" height="100%" fill="url(#swatch)" />
    </Svg>
  </View>;
}

interface LightingOption {
  id: Lighting;
  name: string;
  stops: SkyStops;
}

const cardStyle = {
  borderWidth: 1, borderRadius: 12, minWidth: 0, padding: 8, gap: 5,
} satisfies ViewStyle;

function LightingChoices({ options, selected, palette: p, select }: {
  options: LightingOption[];
  selected: Lighting;
  palette: PondThemePalette;
  select: (id: Lighting) => void;
}) {
  const group = useId();
  if (Platform.OS === 'web') {
    return <div role="radiogroup" aria-label="Lighting" style={{
      display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 118px), 1fr))',
    }}>
      <style>{`.pond-sky-option:has(input:focus-visible) { outline: 2px solid rgb(var(--pond-focus)); outline-offset: 2px; }`}</style>
      {options.map(sky => <label key={sky.id} className="pond-sky-option" style={{
        display: 'grid', ...cardStyle, borderStyle: 'solid', cursor: 'pointer',
        gridColumn: sky.id === 'automatic' ? '1 / -1' : undefined,
        background: selected === sky.id ? p.surfaceMuted : p.surface,
        borderColor: selected === sky.id ? p.accent : p.border,
      }}>
        <span aria-hidden="true" style={{
          height: 25, borderRadius: 5, background: `linear-gradient(to bottom, ${skyGradient(sky.stops)})`,
        }} />
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 23 }}>
          <input type="radio" name={group} value={sky.id} checked={selected === sky.id} onChange={() => select(sky.id)}
            style={{ margin: 0, inlineSize: 14, blockSize: 14, flexShrink: 0, accentColor: p.accent }} />
          <span className="font-body" style={{ color: p.text, fontSize: '0.875rem', overflowWrap: 'anywhere' }}>{sky.name}</span>
        </span>
      </label>)}
    </div>;
  }
  return <View accessibilityRole="radiogroup" accessibilityLabel="Lighting"
    style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
    {options.map(sky => {
      const checked = selected === sky.id;
      return <Pressable key={sky.id} accessibilityRole="radio" accessibilityState={{ checked }}
        accessibilityLabel={sky.name} onPress={() => select(sky.id)}
        style={({ pressed }) => ({
          ...cardStyle, flexGrow: 1, flexBasis: sky.id === 'automatic' ? '100%' : '46%',
          borderColor: checked ? p.accent : p.border,
          backgroundColor: checked || pressed ? p.surfaceMuted : p.surface,
        })}>
        <NativeSwatch stops={sky.stops} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 23 }}>
          <Text style={{ color: p.accent }}>{checked ? '●' : '○'}</Text>
          <Text className="font-body" style={{ flex: 1, color: p.text, fontSize: 14 }}>{sky.name}</Text>
        </View>
      </Pressable>;
    })}
  </View>;
}

export default function AppearanceSettings() {
  const { palette: p, appearance, automaticSky, setAppearance, reducedMotion, appearanceError } = usePondTheme();
  return <View style={{ marginBottom: 32 }}>
    <Text className="text-2xl font-heading font-semibold text-pond-text mb-3">Appearance</Text>
    <View style={{ backgroundColor: p.surface, borderColor: p.border, borderWidth: 1, borderRadius: 24, padding: 16, gap: 20 }}>
      <View>
        <Text className="text-pond-text font-heading font-semibold mb-3">Lighting</Text>
        <LightingChoices
          options={[{ id: 'automatic', name: 'Follow the day', stops: automaticSky.stops }, ...SKY_CATALOGUE]}
          selected={appearance.lighting} palette={p} select={lighting => setAppearance({ lighting })} />
        <Text className="text-pond-subtext text-sm mt-3">Follow the day uses the time on this device.</Text>
      </View>
      <View style={{ height: 1, backgroundColor: p.borderLight }} />
      <View>
        <Text className="text-pond-text font-heading font-semibold mb-3">Atmosphere</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="Atmosphere" style={{ gap: 8 }}>
          {atmospheres.map(option => {
            const selected = appearance.atmosphere === option.value;
            return <Pressable key={option.value} accessibilityRole="radio" aria-checked={selected}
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
      <Text className="text-pond-subtext text-sm">{reducedMotion ? 'Your device requests reduced motion. Pond will stay still.' : 'Appearance is saved on this device.'}</Text>
      {appearanceError && <Text accessibilityRole="alert" style={{ color: p.danger }}>{appearanceError}</Text>}
    </View>
  </View>;
}
