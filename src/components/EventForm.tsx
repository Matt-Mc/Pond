import React from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { EventDraft } from '../lib/eventDetails';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import EventDateInput from './EventDateInput';

export default function EventForm({ value, onChange, disabled }: { value: EventDraft; onChange: (event: EventDraft) => void; disabled?: boolean }) {
  const { palette: p } = usePondTheme();
  const input = { color: p.text, backgroundColor: p.surface, borderColor: p.border, borderWidth: 1, borderRadius: 12, padding: 12, minHeight: 46, fontSize: 14 };
  const label = { color: p.subtext, fontSize: 12, marginBottom: 6 };
  return <View style={{ gap: 14 }}>
    <View><Text style={label}>What’s the plan?</Text><TextInput accessibilityLabel="Event name" placeholder="A walk, dinner, a little get-together…" placeholderTextColor={p.subtext}
      value={value.title} onChangeText={title => onChange({ ...value, title })} maxLength={100} editable={!disabled} style={input} /></View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      <View style={{ flex: 1, minWidth: 150 }}><Text style={label}>Date</Text><EventDateInput type="date" value={value.date} onChange={date => onChange({ ...value, date })} disabled={disabled} /></View>
      <View style={{ flex: 1, minWidth: 120 }}><Text style={label}>Time</Text><EventDateInput type="time" value={value.time} onChange={time => onChange({ ...value, time })} disabled={disabled} /></View>
    </View>
    <View><Text style={label}>How long?</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {[30, 60, 90, 120, 180, ...([30, 60, 90, 120, 180].includes(value.durationMinutes) ? [] : [value.durationMinutes])].map(minutes => <Pressable key={minutes} accessibilityRole="button"
        aria-pressed={value.durationMinutes === minutes}
        accessibilityState={{ selected: value.durationMinutes === minutes, disabled }} disabled={disabled} onPress={() => onChange({ ...value, durationMinutes: minutes })}
        style={{ minHeight: 44, justifyContent: 'center', borderRadius: 22, paddingHorizontal: 13, backgroundColor: value.durationMinutes === minutes ? p.accentLight : p.surface }}>
        <Text style={{ color: value.durationMinutes === minutes ? p.accent : p.text, fontSize: 12,
          textDecorationLine: value.durationMinutes === minutes ? 'underline' : 'none' }}>{minutes < 60 ? `${minutes} min` : `${minutes / 60} hr`}</Text>
      </Pressable>)}
    </View></View>
    <View><Text style={label}>Where? <Text>(optional)</Text></Text><TextInput accessibilityLabel="Event location" placeholder="A place, address, or meeting link" placeholderTextColor={p.subtext}
      value={value.location} onChangeText={location => onChange({ ...value, location })} maxLength={240} editable={!disabled} style={input} /></View>
    <Text style={{ color: p.subtext, fontSize: 11 }}>Times in {value.timezone.replace(/_/g, ' ')} · Shared with accepted friends</Text>
  </View>;
}
