import React from 'react';
import { TextInput } from 'react-native';
import { usePondTheme } from '../lib/theme/PondThemeContext';

export interface EventDateInputProps { type: 'date' | 'time'; value: string; onChange: (value: string) => void; disabled?: boolean; }
export default function EventDateInput({ type, value, onChange, disabled }: EventDateInputProps) {
  const { palette: p } = usePondTheme();
  return <TextInput accessibilityLabel={type === 'date' ? 'Event date' : 'Event time'} value={value} onChangeText={onChange}
    editable={!disabled} placeholder={type === 'date' ? 'YYYY-MM-DD' : 'HH:mm'} placeholderTextColor={p.subtext}
    style={{ color: p.text, backgroundColor: p.surface, borderColor: p.border, borderWidth: 1, borderRadius: 12, padding: 12, minHeight: 46 }} />;
}
