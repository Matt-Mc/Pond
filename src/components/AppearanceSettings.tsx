import React, { useId, useState } from 'react';
import { Platform, Pressable, Text, useWindowDimensions, View } from 'react-native';
import type { ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import type { Atmosphere, Lighting } from '../lib/theme/appearance';
import type { PondThemePalette } from '../lib/theme/pondTheme';
import { SKY_CATALOGUE } from '../lib/theme/skyCatalogue';
import type { ResolvedSky, SkyStops } from '../lib/theme/skyCatalogue';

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

function LightingChoices({ automaticSky, selected, palette: p, select }: {
  automaticSky: ResolvedSky;
  selected: Lighting;
  palette: PondThemePalette;
  select: (id: Lighting) => void;
}) {
  const group = useId();
  const { fontScale } = useWindowDimensions();
  const [nativeWidth, setNativeWidth] = useState(0);
  const descriptionId = group + '-description';
  const description = `${automaticSky.current.name}, moving toward ${automaticSky.next.name}.`;
  const options: LightingOption[] = [
    { id: 'automatic', name: 'Follow the day', stops: automaticSky.stops }, ...SKY_CATALOGUE,
  ];

  if (Platform.OS === 'web') {
    return <div role="radiogroup" aria-label="Lighting" style={{
      display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 7.375rem), 1fr))',
    }}>
      <style>{`.pond-sky-option:has(input:focus-visible) { outline: 2px solid rgb(var(--pond-focus)); outline-offset: 2px; }`}</style>
      {options.map(sky => {
        const checked = selected === sky.id;
        const automatic = sky.id === 'automatic';
        const nameId = group + '-' + sky.id;
        return <label key={sky.id} className="pond-sky-option" style={{
          display: 'grid', position: 'relative', ...cardStyle, borderStyle: 'solid', cursor: 'pointer',
          gridColumn: automatic ? '1 / -1' : undefined,
          background: checked ? p.surfaceMuted : p.surface,
          borderColor: checked ? p.accent : p.border,
        }}>
          <span aria-hidden="true" style={{
            height: 25, borderRadius: 5, background: `linear-gradient(to bottom, ${skyGradient(sky.stops)})`,
          }} />
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 23 }}>
            <input type="radio" name={group} value={sky.id} checked={checked} onChange={() => select(sky.id)}
              aria-labelledby={nameId} aria-describedby={automatic ? descriptionId : undefined}
              style={{ position: 'absolute', margin: 0, opacity: 0 }} />
            <span aria-hidden="true" style={{ color: p.text, width: '1em', flexShrink: 0, textAlign: 'center' }}>
              {checked ? '✓' : '○'}
            </span>
            <span id={nameId} className="font-body" style={{ color: p.text, fontSize: '0.875rem', overflowWrap: 'anywhere' }}>{sky.name}</span>
          </span>
          {automatic && <span id={descriptionId} aria-live="polite" aria-atomic="true" className="font-body"
            style={{ color: p.subtext, fontSize: '0.8125rem', overflowWrap: 'anywhere' }}>{description}</span>}
        </label>;
      })}
    </div>;
  }

  const nativeGap = 8;
  const useTwoColumns = nativeWidth >= 2 * (118 * fontScale) + nativeGap;
  return <View accessibilityRole="radiogroup" accessibilityLabel="Lighting"
    onLayout={event => setNativeWidth(event.nativeEvent.layout.width)}
    style={{ flexDirection: 'row', flexWrap: 'wrap', gap: nativeGap }}>
    {options.map(sky => {
      const checked = selected === sky.id;
      const automatic = sky.id === 'automatic';
      return <Pressable key={sky.id} accessibilityRole="radio" accessibilityState={{ checked }}
        accessibilityLabel={sky.name} accessibilityHint={automatic ? description : undefined}
        accessibilityLiveRegion={automatic ? 'polite' : undefined} onPress={() => select(sky.id)}
        style={({ pressed }) => ({
          ...cardStyle, width: automatic || !useTwoColumns ? '100%' : (nativeWidth - nativeGap) / 2,
          borderColor: checked ? p.accent : p.border,
          backgroundColor: checked || pressed ? p.surfaceMuted : p.surface,
        })}>
        <NativeSwatch stops={sky.stops} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 23 }}>
          <Text accessibilityElementsHidden importantForAccessibility="no" style={{ color: p.text }}>{checked ? '✓' : '○'}</Text>
          <Text className="font-body" style={{ flex: 1, color: p.text, fontSize: 14 }}>{sky.name}</Text>
        </View>
        {automatic && <Text className="font-body" style={{ color: p.subtext, fontSize: 13 }}>{description}</Text>}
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
        <LightingChoices automaticSky={automaticSky}
          selected={appearance.lighting} palette={p} select={lighting => setAppearance({ lighting })} />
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
