import React, { useId, useState } from 'react';
import { Platform, Pressable, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import type { Atmosphere, Lighting } from '../lib/theme/appearance';
import { SKY_CATALOGUE, type SkyStops } from '../lib/theme/skyCatalogue';

const ATMOSPHERES: { value: Atmosphere; label: string; detail: string }[] = [
  { value: 'full', label: 'Full', detail: 'Water, light & gentle life' },
  { value: 'gentle', label: 'Gentle', detail: 'A little less movement' },
  { value: 'still', label: 'Still', detail: 'A peaceful, static scene' },
];
const POS = ['0%', '33%', '67%', '100%'];
const cardStyle = { borderWidth: 1, borderRadius: 12, minWidth: 0, padding: 8, gap: 5 } as const;

export default function AppearanceSettings() {
  const { palette: p, appearance, automaticSky, setAppearance, reducedMotion, appearanceError } = usePondTheme();
  const group = useId();
  const { fontScale } = useWindowDimensions();
  const [nativeWidth, setNativeWidth] = useState(0);
  const descId = group + '-description';
  const desc = `${automaticSky.current.name}, moving toward ${automaticSky.next.name}.`;
  const options: { id: Lighting; name: string; stops: SkyStops }[] = [{ id: 'automatic', name: 'Follow the day', stops: automaticSky.stops }, ...SKY_CATALOGUE];
  const twoCols = nativeWidth >= 2 * (118 * fontScale) + 8;

  return (
    <View style={{ marginBottom: 32 }}>
      <Text className="text-2xl font-heading font-semibold text-pond-text mb-3">Appearance</Text>
      <View style={{ backgroundColor: p.surface, borderColor: p.border, borderWidth: 1, borderRadius: 24, padding: 16, gap: 20 }}>
        <View>
          <Text className="text-pond-text font-heading font-semibold mb-3">Lighting</Text>
          {Platform.OS === 'web' ? (
            <div role="radiogroup" aria-label="Lighting" style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 7.375rem), 1fr))' }}>
              <style>{`.pond-sky-option:has(input:focus-visible) { outline: 2px solid rgb(var(--pond-focus)); outline-offset: 2px; }`}</style>
              {options.map(sky => {
                const checked = appearance.lighting === sky.id, auto = sky.id === 'automatic', nameId = `${group}-${sky.id}`;
                return (
                  <label key={sky.id} className="pond-sky-option" style={{
                    display: 'grid', position: 'relative', ...cardStyle, borderStyle: 'solid', cursor: 'pointer',
                    gridColumn: auto ? '1 / -1' : undefined, background: checked ? p.accentLight : p.surface, borderColor: checked ? p.accent : p.border,
                  }}>
                    <span aria-hidden="true" style={{ height: 25, borderRadius: 5, background: `linear-gradient(to bottom, ${sky.stops.map((c, i) => `${c} ${POS[i]}`).join(', ')})` }} />
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6, minHeight: 23 }}>
                      <input type="radio" name={group} value={sky.id} checked={checked} onChange={() => setAppearance({ lighting: sky.id })} aria-labelledby={nameId} aria-describedby={auto ? descId : undefined} style={{ position: 'absolute', margin: 0, opacity: 0 }} />
                      <span aria-hidden="true" style={{ color: p.text, width: '1em', flexShrink: 0, textAlign: 'center' }}>{checked ? '✓' : '○'}</span>
                      <span id={nameId} className="font-body" style={{ color: p.text, fontSize: '0.875rem', overflowWrap: 'anywhere' }}>{sky.name}</span>
                    </span>
                    {auto && <span id={descId} aria-live="polite" aria-atomic="true" className="font-body" style={{ color: p.subtext, fontSize: '0.8125rem', overflowWrap: 'anywhere' }}>{desc}</span>}
                  </label>
                );
              })}
            </div>
          ) : (
            <View accessibilityRole="radiogroup" accessibilityLabel="Lighting" onLayout={e => setNativeWidth(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {options.map(sky => {
                const checked = appearance.lighting === sky.id, auto = sky.id === 'automatic';
                return (
                  <Pressable key={sky.id} accessibilityRole="radio" accessibilityState={{ checked }} accessibilityLabel={sky.name}
                    accessibilityHint={auto ? desc : undefined} accessibilityLiveRegion={auto ? 'polite' : undefined}
                    onPress={() => setAppearance({ lighting: sky.id })}
                    style={({ pressed }) => ({ ...cardStyle, width: auto || !twoCols ? '100%' : (nativeWidth - 8) / 2, borderColor: checked ? p.accent : p.border, backgroundColor: checked || pressed ? p.accentLight : p.surface })}>
                    <View importantForAccessibility="no-hide-descendants" style={{ height: 25, borderRadius: 5, overflow: 'hidden' }}>
                      <Svg width="100%" height="100%">
                        <Defs><LinearGradient id="swatch" x1="0%" y1="0%" x2="0%" y2="100%">{sky.stops.map((c, i) => <Stop key={POS[i]} offset={POS[i]} stopColor={c} />)}</LinearGradient></Defs>
                        <Rect width="100%" height="100%" fill="url(#swatch)" />
                      </Svg>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 23 }}>
                      <Text accessibilityElementsHidden importantForAccessibility="no" style={{ color: p.text }}>{checked ? '✓' : '○'}</Text>
                      <Text className="font-body" style={{ flex: 1, color: p.text, fontSize: 14 }}>{sky.name}</Text>
                    </View>
                    {auto && <Text className="font-body" style={{ color: p.subtext, fontSize: 13 }}>{desc}</Text>}
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
        <View style={{ height: 1, backgroundColor: p.borderLight }} />
        <View>
          <Text className="text-pond-text font-heading font-semibold mb-3">Atmosphere</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel="Atmosphere" style={{ gap: 8 }}>
            {ATMOSPHERES.map(opt => {
              const sel = appearance.atmosphere === opt.value;
              return (
                <Pressable key={opt.value} accessibilityRole="radio" aria-checked={sel} onPress={() => setAppearance({ atmosphere: opt.value })} accessibilityLabel={`${opt.label} atmosphere`}
                  style={({ pressed }) => ({ minHeight: 60, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 16, backgroundColor: sel || pressed ? p.accentLight : p.surface, borderWidth: 1, borderColor: sel ? p.accent : p.border, flexDirection: 'row', alignItems: 'center', gap: 12 })}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: p.text, fontWeight: '600', fontSize: 15 }}>{opt.label}</Text>
                    <Text style={{ color: p.subtext, fontSize: 13, marginTop: 3 }}>{opt.detail}</Text>
                  </View>
                  <Text style={{ color: p.accent, fontSize: 18 }}>{sel ? '●' : '○'}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <Text className="text-pond-subtext text-sm">{reducedMotion ? 'Your device requests reduced motion. Pond will stay still.' : 'Appearance is saved on this device.'}</Text>
        {appearanceError && <Text accessibilityRole="alert" style={{ color: p.danger }}>{appearanceError}</Text>}
      </View>
    </View>
  );
}
