import { Pressable, Text } from 'react-native';
import { useEffect, useRef, useState } from 'react';
import Avatar from './Avatar';
import { useMiniProfile } from './MiniProfile';
import LoadingFrog from './LoadingFrog';
import { supabase } from '../lib/supabase';
import { Profile } from '../types/database';
import { Modal, ModalBackdrop, ModalContent, ModalHeader, ModalBody, ModalFooter } from '@/components/ui/modal';
import { Button, ButtonText } from '@/components/ui/button';

interface ReactionUsersModalProps {
  visible: boolean;
  onClose: () => void;
  emoji: string;
  postId: string;
  count: number;
}

const PAGE_SIZE = 50;

export default function ReactionUsersModal({ visible, onClose, emoji, postId, count }: ReactionUsersModalProps) {
  const openProfile = useMiniProfile();
  const [users, setUsers] = useState<Pick<Profile, 'id' | 'display_name' | 'avatar_url'>[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [total, setTotal] = useState(count);
  const [offset, setOffset] = useState(0);
  const generation = useRef(0);
  const inFlight = useRef(false);

  const fetchUsers = async (start: number, version: number) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    setError(false);
    try {
      const { data: rows, count: actualCount, error: reactionError } = await supabase
        .from('post_reactions').select('user_id', { count: 'exact' })
        .eq('post_id', postId).eq('emoji', emoji).order('user_id')
        .range(start, start + PAGE_SIZE - 1);
      if (reactionError) throw reactionError;
      const ids = [...new Set<string>((rows || []).map(row => row.user_id))];
      const { data, error: profileError } = ids.length ? await supabase.from('profiles')
        .select('id, display_name, avatar_url').in('id', ids) : { data: [], error: null };
      if (profileError) throw profileError;
      if (version !== generation.current) return;
      const profiles = new Map((data || []).map(profile => [profile.id, profile]));
      const page = ids.map(id => profiles.get(id) || { id, display_name: 'Pond member', avatar_url: null });
      setUsers(previous => start === 0 ? page : [...new Map([...previous, ...page].map(profile => [profile.id, profile])).values()]);
      setOffset(start + (rows?.length || 0));
      setTotal(actualCount ?? count);
    } catch {
      if (version === generation.current) setError(true);
    } finally {
      if (version === generation.current) { setLoading(false); inFlight.current = false; }
    }
  };

  useEffect(() => {
    const version = ++generation.current;
    inFlight.current = false;
    setUsers([]); setOffset(0); setTotal(count); setError(false);
    if (visible) void fetchUsers(0, version);
    return () => { generation.current++; };
  }, [visible, postId, emoji]);

  return <Modal isOpen={visible} onClose={onClose} size="sm">
    <ModalBackdrop />
    <ModalContent className="bg-pond-surface border-pond-sand">
      <ModalHeader className="border-b border-pond-sand/30 pb-3">
        <Text className="text-lg font-semibold text-pond-text">{emoji} {total} {total === 1 ? 'reaction' : 'reactions'}</Text>
      </ModalHeader>
      <ModalBody className="max-h-80">
        {users.map(user => <Pressable key={user.id} accessibilityRole="button" onPress={event => {
          openProfile(user.id, user, event); onClose();
        }} className="flex-row items-center p-3">
          <Avatar avatarUrl={user.avatar_url || undefined} displayName={user.display_name || 'Pond member'} size="sm" className="mr-3" />
          <Text className="text-pond-text font-medium">{user.display_name || 'Pond member'}</Text>
        </Pressable>)}
        {loading && <LoadingFrog message="Loading reactions..." />}
        {error && <Text accessibilityRole="alert" className="text-pond-danger py-3">Reactions couldn’t be loaded. Please try again.</Text>}
        {!loading && (error || offset < total) && <Button variant="outline" onPress={() => void fetchUsers(offset, generation.current)}>
          <ButtonText>{error ? 'Retry loading reactions' : 'Load more people'}</ButtonText>
        </Button>}
        {!loading && !error && total === 0 && <Text className="text-pond-subtext py-3">No reactions yet.</Text>}
      </ModalBody>
      <ModalFooter className="border-t border-pond-sand/30 pt-3">
        <Button onPress={onClose} variant="outline"><ButtonText>Close</ButtonText></Button>
      </ModalFooter>
    </ModalContent>
  </Modal>;
}
