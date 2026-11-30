import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Button, ButtonText } from '@/components/ui/button';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { weeklyQuestion } from '../lib/weeklyQuestion';

export default function WeeklyQuestion({ userId, disabled, onUse }: {
  userId: string;
  disabled: boolean;
  onUse: (question: string) => void;
}) {
  const { palette: p } = usePondTheme();
  const [question, setQuestion] = useState(() => weeklyQuestion(new Date()));
  const [open, setOpen] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [dismissedWeek, setDismissedWeek] = useState(() => {
    try {
      return window.localStorage.getItem('pond.weekly-question.v1:' + userId);
    } catch {
      return null;
    }
  });
  const currentWeek = String(question.week);

  useEffect(() => {
    const refresh = () => setQuestion(weeklyQuestion(new Date()));
    const timer = setTimeout(refresh, Math.max(0, question.nextMonday - Date.now()));
    window.addEventListener('focus', refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [question.nextMonday]);

  if (dismissedWeek === currentWeek) return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem('pond.weekly-question.v1:' + userId, currentWeek);
      setDismissedWeek(currentWeek);
      setOpen(false);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  };

  return <>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open, disabled }}
      disabled={disabled} onPress={() => setOpen(!open)}
      style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 10, borderRadius: 12,
        justifyContent: 'center', backgroundColor: pressed || open ? p.surfaceMuted : 'transparent',
        opacity: disabled ? 0.5 : 1 })}>
      <Text style={{ color: p.accent, fontFamily: 'Manrope_600SemiBold', fontSize: 14 }}>Weekly question</Text>
    </Pressable>
    {open && <View testID="weekly-question" style={{ flexBasis: '100%', backgroundColor: p.surface,
      borderWidth: 1, borderColor: p.border, borderRadius: 16, padding: 14, gap: 8 }}>
      <Text accessibilityLiveRegion="polite" style={{ color: p.text, fontSize: 16 }}>{question.text}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Button variant="outline" size="sm" isDisabled={disabled} onPress={() => onUse(question.text)}>
          <ButtonText>Add to draft</ButtonText>
        </Button>
        <Button variant="link" size="sm" isDisabled={disabled} onPress={dismiss}>
          <ButtonText>Dismiss for this week</ButtonText>
        </Button>
      </View>
      {storageError && <Text accessibilityRole="alert" style={{ color: p.danger }}>
        Your dismissal couldn’t be saved on this device. Try again.
      </Text>}
    </View>}
  </>;
}
