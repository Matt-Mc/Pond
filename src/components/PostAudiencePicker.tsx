import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ScreenProps } from '../navigation/types';
import { PersonalPond } from '../lib/personalPonds';

interface Props {
  ponds: PersonalPond[];
  label: string;
  status: 'loading' | 'ready' | 'error';
  disabled: boolean;
  needsReview: boolean;
  onChoose: (pond?: PersonalPond) => void;
  onRetry: () => void;
}

export default function PostAudiencePicker({ ponds, label, status, disabled, needsReview, onChoose, onRetry }: Props) {
  const [open, setOpen] = useState(false);
  const navigation = useNavigation<ScreenProps<'Feed'>['navigation']>();
  function choose(pond?: PersonalPond) { onChoose(pond); setOpen(false); }

  return <View className="mx-5 mb-3">
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} disabled={disabled} onPress={() => setOpen(!open)}
      className="self-start flex-row flex-wrap items-center gap-2 rounded-full bg-pond-surface-muted px-4 min-h-[44px]">
      <Text className="text-pond-subtext">Share with</Text><Text className="text-pond-accent font-semibold">{label} ▾</Text>
    </Pressable>
    {needsReview && <Text accessibilityRole="alert" className="text-pond-danger mt-2">Your saved audience has changed. Choose who can see this post.</Text>}
    {open && <View className="mt-2 rounded-2xl border border-pond-border bg-pond-surface px-4">
      <Pressable accessibilityRole="button" disabled={disabled} onPress={() => choose()} className="py-3 min-h-[44px]">
        <Text className="text-pond-text font-semibold">All friends</Text>
      </Pressable>
      {status === 'loading' && <Text className="py-2 text-pond-subtext">Loading Ponds…</Text>}
      {status === 'error' && <Pressable accessibilityRole="button" onPress={onRetry} className="py-3"><Text className="text-pond-accent">Couldn’t load Ponds. Retry</Text></Pressable>}
      {status === 'ready' && ponds.map(pond => <Pressable key={pond.id} accessibilityRole="button" disabled={disabled || !pond.recipient_ids.length}
        onPress={() => choose(pond)} className="border-t border-pond-border py-3">
        <Text className="text-pond-text font-semibold">{pond.name} · {pond.recipient_ids.length}</Text>
        <Text className="text-pond-subtext text-sm mt-1">{pond.recipient_names.join(', ') || 'Add friends to this Pond to share with it.'}</Text>
      </Pressable>)}
      <Pressable accessibilityRole="button" disabled={disabled} onPress={() => { setOpen(false); navigation.navigate('Friends'); }} className="border-t border-pond-border py-3">
        <Text className="text-pond-accent">Manage Ponds in Friends</Text>
      </Pressable>
    </View>}
  </View>;
}
