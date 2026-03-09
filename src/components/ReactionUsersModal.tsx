import { View, Text } from 'react-native';
import { useEffect, useState, useCallback } from 'react';
import Avatar from './Avatar';
import LoadingFrog from './LoadingFrog';
import { supabase } from '../lib/supabase';
import { Profile } from '../types/database';
import { Modal, ModalBackdrop, ModalContent, ModalHeader, ModalBody, ModalFooter } from '@/components/ui/modal';
import { Button, ButtonText } from '@/components/ui/button';

interface ReactionUsersModalProps {
  visible: boolean;
  onClose: () => void;
  emoji: string;
  userIds: string[];
}

export default function ReactionUsersModal({
  visible,
  onClose,
  emoji,
  userIds,
}: ReactionUsersModalProps) {
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .in('id', userIds);

      if (error) {
        console.error('Error fetching user profiles:', error);
        return;
      }

      setUsers(data || []);
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoading(false);
    }
  }, [userIds]);

  useEffect(() => {
    if (visible && userIds.length > 0) {
      fetchUsers();
    }
  }, [visible, userIds, fetchUsers]);

  return (
    <Modal isOpen={visible} onClose={onClose} size="sm">
      <ModalBackdrop />
      <ModalContent className="bg-pond-surface border-pond-sand">
        {/* Header */}
        <ModalHeader className="border-b border-pond-sand/30 pb-3">
          <View className="flex-row items-center">
            <Text className="text-2xl mr-2">{emoji}</Text>
            <Text className="text-lg font-semibold text-pond-text">
              {userIds.length} {userIds.length === 1 ? 'reaction' : 'reactions'}
            </Text>
          </View>
        </ModalHeader>

        {/* User List */}
        <ModalBody className="max-h-80">
          {loading ? (
            <View className="p-8 items-center">
              <LoadingFrog message="Loading reactions..." />
            </View>
          ) : (
            <View className="py-2">
              {users.map((user) => (
                <View
                  key={user.id}
                  className="flex-row items-center p-3 rounded-lg"
                >
                  {user.avatar_url ? (
                    <Avatar
                      avatarUrl={user.avatar_url}
                      displayName={user.display_name || ''}
                      size="sm"
                      className="mr-3"
                    />
                  ) : (
                    <View className="w-10 h-10 rounded-full bg-pond-accent/20 items-center justify-center mr-3">
                      <Text className="text-pond-accent text-lg font-medium">
                        {(user.display_name || 'U')[0].toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <Text className="text-pond-text font-medium">
                    {user.display_name || 'Anonymous User'}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </ModalBody>

        {/* Close Button */}
        <ModalFooter className="border-t border-pond-sand/30 pt-3">
          <Button onPress={onClose} variant="outline" className="flex-1 border-outline-200">
            <ButtonText className="text-pond-text">Close</ButtonText>
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
