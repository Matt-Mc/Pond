import { Modal, View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { useEffect, useState, useCallback } from 'react';
import Avatar from './Avatar';
import LoadingFrog from './LoadingFrog';
import { supabase } from '../lib/supabase';
import { Profile } from '../types/database';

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
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={onClose}
    >
      <TouchableOpacity
        activeOpacity={1}
        onPress={onClose}
        className="flex-1 bg-black/50 justify-center items-center p-4"
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={(e) => e.stopPropagation()}
          className="bg-slate-800 rounded-2xl border border-slate-700 w-full max-w-sm"
        >
          {/* Header */}
          <View className="p-4 border-b border-slate-700 flex-row items-center">
            <Text className="text-2xl mr-2">{emoji}</Text>
            <Text className="text-lg font-semibold text-white">
              {userIds.length} {userIds.length === 1 ? 'reaction' : 'reactions'}
            </Text>
          </View>

          {/* User List */}
          <ScrollView className="max-h-80">
            {loading ? (
              <View className="p-8 items-center">
                <LoadingFrog message="Loading reactions..." />
              </View>
            ) : (
              <View className="p-2">
                {users.map((user) => (
                  <View
                    key={user.id}
                    className="flex-row items-center p-3 rounded-lg"
                  >
                    {user.avatar_url ? (
                      <View className="w-10 h-10 rounded-full bg-slate-700 mr-3" />
                    ) : (
                      <View className="w-10 h-10 rounded-full bg-slate-700 items-center justify-center mr-3">
                        <Text className="text-white text-lg">
                          {(user.display_name || 'U')[0].toUpperCase()}
                        </Text>
                      </View>
                    )}
                    <Text className="text-white font-medium">
                      {user.display_name || 'Anonymous User'}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

          {/* Close Button */}
          <View className="p-4 border-t border-slate-700">
            <TouchableOpacity
              onPress={onClose}
              className="py-2 items-center"
            >
              <Text className="text-slate-400 font-medium">Close</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}
