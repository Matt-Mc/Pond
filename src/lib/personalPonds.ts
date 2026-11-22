import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from './supabase';

export interface PersonalPond {
  id: string;
  name: string;
  recipient_ids: string[];
  recipient_names: string[];
}

export function usePersonalPonds(userId: string) {
  const [ponds, setPonds] = useState<PersonalPond[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [revision, setRevision] = useState(0);
  useFocusEffect(useCallback(() => {
    let current = true;
    setStatus('loading');
    async function load() {
      try {
        const { data, error } = await supabase.from('personal_pond_choices')
          .select('id,name,recipient_ids,recipient_names').eq('owner_id', userId).order('name');
        if (error) throw error;
        if (current) { setPonds(data || []); setStatus('ready'); }
      } catch {
        if (current) setStatus('error');
      }
    }
    void load();
    return () => { current = false; };
  }, [userId, revision]));
  return { ponds, status, reload: () => setRevision(value => value + 1) };
}
