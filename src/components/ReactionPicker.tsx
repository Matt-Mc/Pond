import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, SectionList, StyleSheet,
  Text, TextInput, useWindowDimensions, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { toneNames, tones, useReactionPicker, type ReactionPickerProps } from '../lib/useReactionPicker';

function PickerSheet({ onClose, onSelect, selected }: Omit<ReactionPickerProps, 'open'>) {
  const { palette: p } = usePondTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { search, setSearch, term, sections, tone, changeTone, choose } = useReactionPicker(onSelect);
  const [showTones, setShowTones] = useState(false);
  const sheetWidth = Math.min(width, 480);
  const columns = Math.max(1, Math.floor((sheetWidth - 32) / 46));
  const cellWidth = (sheetWidth - 32) / columns;

  const groups = useMemo(() => sections.map(({ title, data }) => {
    const rows = [];
    for (let index = 0; index < data.length; index += columns) rows.push(data.slice(index, index + columns));
    return { title, data: rows };
  }), [sections, columns]);

  return <Modal visible transparent animationType="slide" onRequestClose={onClose}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.overlay}>
      <Pressable accessible={false} onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: p.overlay + '99' }]} />
      <View accessibilityViewIsModal style={[styles.sheet, {
        width: sheetWidth, backgroundColor: p.surface, paddingBottom: Math.max(insets.bottom, 12),
      }]}>
        <View style={styles.toolbar}>
          <Text accessibilityRole="header" style={[styles.title, { color: p.text }]}>Choose a reaction</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close emoji picker" onPress={onClose} style={styles.control}>
            <Text style={{ color: p.text, fontSize: 24 }}>×</Text>
          </Pressable>
        </View>
        <View style={styles.toolbar}>
          <TextInput accessibilityLabel="Search emoji" placeholder="Search emoji" value={search}
            onChangeText={setSearch} autoCorrect={false} autoCapitalize="none" returnKeyType="search"
            placeholderTextColor={p.subtext} style={[styles.input, { color: p.text, backgroundColor: p.surfaceMuted }]} />
          <Pressable accessibilityRole="button" accessibilityLabel="Emoji skin tone" accessibilityState={{ expanded: showTones }}
            onPress={() => setShowTones(!showTones)} style={styles.control}><Text style={styles.emoji}>✋{tone}</Text></Pressable>
        </View>
        {showTones && <View style={styles.tones}>
          {tones.map((value, index) => <Pressable key={value} accessibilityRole="button"
            accessibilityLabel={toneNames[index] + ' skin tone'} accessibilityState={{ selected: value === tone }}
            onPress={() => { changeTone(value); setShowTones(false); }}
            style={[styles.control, { borderBottomWidth: 2, borderBottomColor: value === tone ? p.accent : 'transparent',
              backgroundColor: value === tone ? p.accentLight : 'transparent' }]}>
            <Text style={styles.emoji}>✋{value}</Text>
          </Pressable>)}
        </View>}
        <SectionList key={term} sections={groups} keyboardShouldPersistTaps="handled"
          stickySectionHeadersEnabled keyExtractor={row => row[0].emoji}
          renderSectionHeader={({ section }) => <Text accessibilityRole="header"
            style={[styles.heading, { color: p.textSoft, backgroundColor: p.surface }]}>{section.title}</Text>}
          renderSectionFooter={({ section }) => section.data.length ? null :
            <Text accessibilityLiveRegion="polite" style={{ color: p.subtext }}>No emoji found. Try another search.</Text>}
          renderItem={({ item: row }) => <View style={styles.row}>{row.map(item => {
            const active = selected.includes(item.emoji);
            return <Pressable key={item.emoji} accessibilityRole="button" accessibilityLabel={item.name}
              accessibilityState={{ selected: active }} onPress={() => choose(item.emoji)}
              style={[styles.control, { width: cellWidth, borderBottomWidth: 2, borderBottomColor: active ? p.accent : 'transparent',
                backgroundColor: active ? p.accentLight : 'transparent' }]}>
              <Text style={styles.emoji}>{item.emoji}</Text>
            </Pressable>;
          })}</View>} />
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

export default function ReactionPicker({ open, ...props }: ReactionPickerProps) {
  return open ? <PickerSheet {...props} /> : null;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { height: '72%', maxHeight: 560, paddingHorizontal: 16, paddingTop: 8, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { fontSize: 19, fontWeight: '600' },
  control: { minWidth: 44, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  input: { flex: 1, minHeight: 44, borderRadius: 12, paddingHorizontal: 12, fontSize: 16 },
  tones: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  emoji: { fontSize: 25 },
  row: { flexDirection: 'row' },
  heading: { paddingVertical: 8, fontSize: 14, fontWeight: '600' },
});
