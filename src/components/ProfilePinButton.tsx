import React, { useRef, useState } from 'react';
import { Text, TouchableOpacity } from 'react-native';
import { showConfirm } from '../lib/alerts';
import { supabase } from '../lib/supabase';
import { useToast } from '../lib/ToastContext';
import { Post } from '../types/database';

interface ProfilePinButtonProps {
  post: Post;
  onChange: (id: string, pinned: boolean) => void;
}

export default function ProfilePinButton({ post, onChange }: ProfilePinButtonProps) {
  const toast = useToast();
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);

  async function togglePin() {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    const pin = !post.is_pinned;
    try {
      const expiresAt = Date.parse(post.created_at) + 30 * 24 * 60 * 60 * 1000;
      if (!pin && Date.now() >= expiresAt && !await showConfirm('Unpin this post?',
        'This post is at least 30 days old. Unpinning it makes it eligible for deletion at the next cleanup.')) return;

      const { data, error } = await supabase.from('posts')
        .update({ is_pinned: pin }).eq('id', post.id).eq('user_id', post.user_id)
        .select('is_pinned').single();
      if (error) throw error;
      onChange(post.id, data.is_pinned);
      toast.showSuccess(pin ? 'Pinned to your profile. This post stays until you unpin or delete it.'
        : 'Unpinned. The original 30-day expiry applies again.');
    } catch {
      toast.showError('Couldn’t change this pin. Refresh your profile and try again.');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return <TouchableOpacity accessibilityRole="button" disabled={saving} onPress={togglePin}
    accessibilityState={{ disabled: saving, busy: saving }}
    className="min-h-[44px] justify-center px-3 rounded-full bg-pond-surface-muted">
    <Text className="text-sm font-medium text-pond-accent">
      {saving ? 'Saving…' : post.is_pinned ? 'Unpin from profile' : 'Pin to profile'}
    </Text>
  </TouchableOpacity>;
}
