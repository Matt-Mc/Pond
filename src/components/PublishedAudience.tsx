import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';

export default function PublishedAudience({ recipients }: { recipients: string[] }) {
  const [open, setOpen] = useState(false);
  const [names, setNames] = useState<string[]>();
  const [failed, setFailed] = useState(false);
  async function toggle() {
    setOpen(!open);
    if (open || names) return;
    setFailed(false);
    try {
      const { data, error } = await supabase.from('profiles').select('id,display_name').in('id', recipients);
      if (error) throw error;
      const byId = new Map(data?.map(profile => [profile.id, profile.display_name]));
      setNames(recipients.map(id => byId.get(id) || 'Unavailable profile'));
    } catch { setFailed(true); }
  }
  return <View className="mb-3">
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={toggle}
      className="self-start bg-pond-surface-muted rounded-full px-3 min-h-[44px] justify-center">
      <Text className="text-xs font-semibold text-pond-accent">Shared with selected friends · {recipients.length} ▾</Text>
    </Pressable>
    {open && <Text className="text-sm text-pond-subtext mt-2">{failed ? 'Couldn’t load names. Close and reopen to retry.' : names ? names.join(', ') : 'Loading friends…'}</Text>}
  </View>;
}
