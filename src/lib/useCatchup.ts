import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from './supabase';
import { comparePostTimes, parseCheckpoint } from './catchup';

// The feed is keyed by account. A late response cannot update the next user's feed.
export function useCatchup(userId: string) {
  const [checkpoint, setCheckpoint] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const pending = useRef<string | null>(null);
  const request = useRef(0);
  const legacyKey = `pond.catchup.v1:${userId}`;

  const sync = useCallback(async (through?: string) => {
    // A failed write keeps the original snapshot even if newer posts arrive before retry.
    if (through) pending.current = through;
    const mark = pending.current;
    const version = ++request.current;
    setSaving(Boolean(mark));
    try {
      const legacy = await AsyncStorage.getItem(legacyKey).catch(() => null);
      let boundary = mark;
      if (legacy && Number.isFinite(Date.parse(legacy)) && (!mark || comparePostTimes(legacy, mark) > 0)) boundary = legacy;
      if (version !== request.current) return false;
      // Keep an explicit mark across an offline reload until the server acknowledges it.
      if (mark && boundary && boundary !== legacy) await AsyncStorage.setItem(legacyKey, boundary).catch(() => {});
      if (boundary) {
        setCheckpoint(previous => previous && comparePostTimes(previous, boundary) > 0 ? previous : boundary);
        setReady(true);
      }
      const { data, error } = await supabase.rpc('sync_catchup', { p_user_id: userId, p_through: boundary });
      if (error) throw error;
      const saved = parseCheckpoint(data);
      if (version !== request.current) return false;
      setCheckpoint(previous => previous && (!saved || comparePostTimes(previous, saved) > 0) ? previous : saved);
      pending.current = null;
      setReady(true);
      setFailed(false);
      if (legacy !== null || mark) await AsyncStorage.removeItem(legacyKey).catch(() => {});
      return true;
    } catch {
      if (version === request.current) setFailed(true);
      return false;
    } finally {
      if (version === request.current) setSaving(false);
    }
  }, [legacyKey, userId]);

  async function markPreview(through: string, offeredIds: string[]): Promise<boolean> {
    const { data, error } = await supabase.rpc('mark_catchup_preview', {
      p_account_id: userId,
      p_through: through,
      p_offered_ids: offeredIds,
    });
    if (error) throw error;
    if (data === null) return false;
    if (typeof data !== 'string') throw new Error('Invalid reading checkpoint');
    const saved = parseCheckpoint(data);
    setCheckpoint(previous => previous && comparePostTimes(previous, data) > 0 ? previous : saved);
    return true;
  }

  useFocusEffect(useCallback(() => {
    void sync();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void sync();
    });
    return () => subscription.remove();
  }, [sync]));
  return { checkpoint, ready, failed, saving, sync, markPreview };
}
