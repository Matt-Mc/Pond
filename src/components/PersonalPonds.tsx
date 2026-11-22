import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { PersonalPond, usePersonalPonds } from '../lib/personalPonds';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/ToastContext';
import { showConfirm } from '../lib/alerts';
import Avatar from './Avatar';

export interface PondFriend {
  id: string;
  friendshipId: string;
  display_name: string;
  avatar_url?: string;
}

export default function PersonalPonds({ userId, friends }: { userId: string; friends: PondFriend[] }) {
  const { ponds, status, reload } = usePersonalPonds(userId);
  const toast = useToast();
  const [editor, setEditor] = useState<{ id?: string; name: string; selected: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const open = (pond?: PersonalPond) => setEditor({ id: pond?.id, name: pond?.name || '', selected: pond?.recipient_ids || [] });

  async function save() {
    if (!editor || busy) return;
    const fields = { name: editor.name.trim(), friendship_ids: friends.filter(f => editor.selected.includes(f.id)).map(f => f.friendshipId) };
    setBusy(true);
    try {
      const query = editor.id ? supabase.from('personal_ponds').update(fields).eq('id', editor.id) : supabase.from('personal_ponds').insert(fields);
      const { error } = await query.select('id').single();
      if (error) throw error;
      setEditor(null);
      reload();
      toast.showSuccess('Pond saved.');
    } catch (error) {
      toast.showError((error as { code?: string }).code === '23505' ? 'You already have a Pond with that name.' : 'Couldn’t save this Pond. Check your friends and try again.');
    } finally { setBusy(false); }
  }

  async function remove() {
    if (!editor?.id || busy || !await showConfirm('Delete this Pond?', 'Previously shared posts will keep their original audience.')) return;
    setBusy(true);
    try {
      const { error } = await supabase.from('personal_ponds').delete().eq('id', editor.id);
      if (error) throw error;
      setEditor(null);
      reload();
    } catch { toast.showError('Couldn’t delete this Pond. Please try again.'); }
    finally { setBusy(false); }
  }

  return <View className="mb-5 p-5 bg-pond-surface rounded-3xl border border-pond-border">
    <View className="flex-row items-center justify-between gap-3">
      <Text className="text-pond-text font-heading font-bold text-xl">Personal Ponds</Text>
      {!editor && friends.length > 0 && <Pressable accessibilityRole="button" onPress={() => open()} className="rounded-full bg-pond-action px-4 min-h-[44px] justify-center">
        <Text className="text-pond-on-accent font-semibold">New Pond</Text>
      </Pressable>}
    </View>
    {editor ? <View className="mt-3 gap-2">
      <Text className="text-pond-subtext">Only you see the Pond name.</Text>
      <TextInput accessibilityLabel="Pond name" placeholder="Pond name" maxLength={60} value={editor.name}
        editable={!busy} onChangeText={name => setEditor({ ...editor, name })}
        className="border border-pond-border bg-pond-surface-muted rounded-xl text-pond-text p-3" />
      <Text className="text-pond-text font-semibold mt-2">Choose friends · {editor.selected.length} selected</Text>
      {friends.map(friend => {
        const checked = editor.selected.includes(friend.id);
        return <Pressable key={friend.id} accessibilityRole="checkbox" accessibilityState={{ checked }}
          accessibilityLabel={friend.display_name} disabled={busy}
          onPress={() => setEditor({ ...editor, selected: checked ? editor.selected.filter(id => id !== friend.id) : [...editor.selected, friend.id] })}
          className="flex-row items-center min-h-[44px] gap-3">
          <Avatar displayName={friend.display_name} avatarUrl={friend.avatar_url} size="sm" />
          <Text className="flex-1 text-pond-text">{friend.display_name}</Text>
          <Text className="text-pond-accent text-xl">{checked ? '☑' : '☐'}</Text>
        </Pressable>;
      })}
      <View className="flex-row items-center justify-end flex-wrap gap-4 mt-2">
        {editor.id && <Pressable accessibilityRole="button" disabled={busy} onPress={remove} className="mr-auto py-3"><Text className="text-pond-danger">Delete Pond</Text></Pressable>}
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => setEditor(null)} className="py-3"><Text className="text-pond-subtext">Cancel</Text></Pressable>
        <Pressable accessibilityRole="button" disabled={busy || !editor.name.trim() || !editor.selected.length} onPress={save}
          className={`rounded-full bg-pond-action px-4 py-3 ${busy || !editor.name.trim() || !editor.selected.length ? 'opacity-50' : ''}`}>
          <Text className="text-pond-on-accent font-semibold">{busy ? 'Saving…' : 'Save Pond'}</Text>
        </Pressable>
      </View>
    </View> : status === 'error' ? <Pressable accessibilityRole="button" onPress={reload} className="py-3"><Text className="text-pond-accent">Couldn’t load Ponds. Retry</Text></Pressable>
      : status === 'loading' ? <Text className="text-pond-subtext py-2">Loading Ponds…</Text>
      : ponds.length === 0 ? <Text className="text-pond-subtext mt-2">Choose friends to share posts with a smaller circle.</Text>
      : ponds.map(pond => <Pressable key={pond.id} accessibilityRole="button" accessibilityLabel={`Edit ${pond.name}`} onPress={() => open(pond)}
        className="mt-3 px-4 py-3 rounded-xl bg-pond-surface-muted flex-row items-center gap-3">
        <View className="flex-1"><Text className="text-pond-text font-semibold">{pond.name}</Text>
          <Text numberOfLines={1} className="text-pond-subtext text-sm">{pond.recipient_names.join(', ') || 'No current friends'}</Text></View>
        <Text className="text-pond-accent">Edit</Text>
      </Pressable>)}
  </View>;
}
