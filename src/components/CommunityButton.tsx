import { TouchableOpacity, Text, View } from 'react-native';
import { useState } from 'react';
import CommunityModal from './CommunityModal';

export default function CommunityButton() {
  const [modalVisible, setModalVisible] = useState(false);

  return (
    <>
      <TouchableOpacity
        onPress={() => setModalVisible(true)}
        className="absolute bottom-6 left-6 bg-teal-500 rounded-full w-14 h-14 items-center justify-center shadow-lg active:bg-teal-600"
        style={{
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.3,
          shadowRadius: 8,
          elevation: 8,
        }}
      >
        <Text className="text-2xl">💬</Text>
      </TouchableOpacity>

      <CommunityModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
      />
    </>
  );
}
