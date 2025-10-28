import { Modal, View, Text, TouchableOpacity, Linking } from 'react-native';

interface CommunityModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function CommunityModal({ visible, onClose }: CommunityModalProps) {
  const handleDiscordPress = () => {
    // TODO: Replace with your actual Discord invite link
    const discordUrl = 'https://discord.gg/f5D5hhB7tq';
    Linking.openURL(discordUrl);
  };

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
        className="flex-1 bg-black/50 justify-end items-start p-4"
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={(e) => e.stopPropagation()}
          className="bg-slate-800 rounded-2xl border border-slate-700 mb-20 ml-2 shadow-xl"
        >
          {/* Header */}
          <View className="p-6 border-b border-slate-700">
            <Text className="text-xl font-bold text-white mb-1">Join Our Community</Text>
            <Text className="text-slate-400 text-sm">
              Connect with other Pond users
            </Text>
          </View>

          {/* Content */}
          <View className="p-6">
            <TouchableOpacity
              onPress={handleDiscordPress}
              className="bg-indigo-600 rounded-lg p-4 flex-row items-center justify-center active:bg-indigo-700"
            >
              <Text className="text-4xl mr-3">💬</Text>
              <View>
                <Text className="text-white font-bold text-lg">Discord Community</Text>
                <Text className="text-indigo-200 text-sm">Chat, share, and get support</Text>
              </View>
            </TouchableOpacity>
          </View>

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
