import React from 'react';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import type { EventDateInputProps } from './EventDateInput';

export default function EventDateInput({ type, value, onChange, disabled }: EventDateInputProps) {
  const { palette: p } = usePondTheme();
  return <input type={type} aria-label={type === 'date' ? 'Event date' : 'Event time'} value={value} disabled={disabled}
    onChange={event => onChange(event.target.value)} style={{ boxSizing: 'border-box', width: '100%', minWidth: 0, color: p.text,
      background: p.surface, border: `1px solid ${p.border}`, borderRadius: 12, padding: 12, minHeight: 46, font: 'inherit', fontSize: 14 }} />;
}
