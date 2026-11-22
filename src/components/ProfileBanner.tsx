import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { BannerColour } from '../types/database';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { PondThemePalette } from '../lib/theme/pondTheme';

const colours = {
  sky: { name: 'Sky', fill: '#B6D9ED', ripple: '#82B0CC' },
  lilac: { name: 'Lilac', fill: '#CDBFE7', ripple: '#A897CC' },
  peach: { name: 'Peach', fill: '#F4C7A6', ripple: '#D79E78' },
  rose: { name: 'Rose', fill: '#EAB9C5', ripple: '#CB8D9D' },
  slate: { name: 'Slate', fill: '#889DAF', ripple: '#637C90' },
};
const choices: BannerColour[] = ['pond', 'sky', 'lilac', 'peach', 'rose', 'slate'];

function swatch(colour: BannerColour, palette: PondThemePalette) {
  return colour === 'pond' || !colours[colour]
    ? { name: 'Pond', fill: palette.water, ripple: palette.waterDeep }
    : colours[colour];
}

export function ProfileBanner({ colour }: { colour: BannerColour }) {
  const { palette } = usePondTheme();
  const { fill, ripple } = swatch(colour, palette);
  return <View testID="profile-banner" style={{ height: 68, overflow: 'hidden', backgroundColor: fill }}>
    {[118, 166, 218].map(size => <View key={size} pointerEvents="none" style={{ position: 'absolute',
      width: size * 2, height: size, right: 46 - size, top: 10 - size / 2,
      borderRadius: '50%', borderWidth: 2, borderColor: ripple }} />)}
  </View>;
}

export function BannerChoices({ value, disabled, onChange }: {
  value: BannerColour; disabled: boolean; onChange: (colour: BannerColour) => void;
}) {
  const { palette: p } = usePondTheme();
  return <View style={{ marginHorizontal: 20, borderTopWidth: 1, borderColor: p.border, paddingVertical: 14, gap: 10 }}>
    <Text accessibilityRole="header" style={{ color: p.text, fontSize: 15, fontFamily: 'Manrope_700Bold' }}>Banner colour</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {choices.map(colour => {
        const { name, fill } = swatch(colour, p);
        const selected = value === colour;
        return <Pressable key={colour} accessibilityRole="button" accessibilityLabel={name}
          accessibilityState={{ selected, disabled }} disabled={disabled} onPress={() => onChange(colour)}
          style={({ pressed }) => ({ flexBasis: '30%', flexGrow: 1, minWidth: 72, minHeight: 48, gap: 5,
            flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 4, borderRadius: 12,
            borderWidth: 1, borderColor: selected ? p.accent : p.border, backgroundColor: pressed || selected ? p.pageSoft : p.surface })}>
          <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: fill, alignItems: 'center', justifyContent: 'center' }}>
            {selected && <Text aria-hidden style={{ color: colour === 'pond' ? p.text : '#263542', fontSize: 13, fontWeight: 'bold' }}>✓</Text>}
          </View>
          <Text style={{ fontSize: 13, color: p.text }}>{name}</Text>
        </Pressable>;
      })}
    </View>
  </View>;
}
