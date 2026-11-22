import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ScreenProps } from '../navigation/types';
import { PersonalPond } from '../lib/personalPonds';

interface Props {
  ponds: PersonalPond[];
  open: boolean;
  status: 'loading' | 'ready' | 'error';
  disabled: boolean;
  needsReview: boolean;
  onChoose: (pond?: PersonalPond) => void;
  onRetry: () => void;
  onDismiss: () => void;
}

export default function PostAudiencePicker({ ponds, open, status, disabled, needsReview, onChoose, onRetry, onDismiss }: Props) {
  const navigation = useNavigation<ScreenProps<'Feed'>['navigation']>();
  if (!open && !needsReview) return null;

  return <View className="mx-5 mb-3">
    {needsReview && <Text accessibilityRole="alert" className="text-pond-danger mt-2">Your saved audience has changed. Choose who can see this post.</Text>}
    {open && <View className="mt-2 rounded-2xl border border-pond-border bg-pond-surface px-4">
      <Pressable accessibilityRole="button" disabled={disabled} onPress={() => onChoose()} className="py-3 min-h-[44px]">
        <Text className="text-pond-text font-semibold">All friends</Text>
      </Pressable>
      {status === 'loading' && <Text className="py-2 text-pond-subtext">Loading Ponds…</Text>}
      {status === 'error' && <Pressable accessibilityRole="button" onPress={onRetry} className="py-3"><Text className="text-pond-accent">Couldn’t load Ponds. Retry</Text></Pressable>}
      {status === 'ready' && ponds.map(pond => <Pressable key={pond.id} accessibilityRole="button" disabled={disabled || !pond.recipient_ids.length}
        onPress={() => onChoose(pond)} className="border-t border-pond-border py-3">
        <Text className="text-pond-text font-semibold">{pond.name} · {pond.recipient_ids.length}</Text>
        <Text className="text-pond-subtext text-sm mt-1">{pond.recipient_names.join(', ') || 'Add friends to this Pond to share with it.'}</Text>
      </Pressable>)}
      <Pressable accessibilityRole="button" disabled={disabled} onPress={() => { onDismiss(); navigation.navigate('Friends'); }} className="border-t border-pond-border py-3">
        <Text className="text-pond-accent">Manage Ponds in Friends</Text>
      </Pressable>
    </View>}
  </View>;
}
