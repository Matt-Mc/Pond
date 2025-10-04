import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useAuth } from '../lib/AuthContext';

export default function HomeScreen() {
  const { user, signOut } = useAuth();

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error: any) {
      console.error('Sign out error:', error.message);
    }
  };

  return (
    <View className="flex-1 bg-gradient-to-br from-blue-400 to-purple-500 items-center justify-center p-6">
      <View className="bg-white rounded-3xl p-8 shadow-2xl w-full max-w-md">
        <Text className="text-4xl font-bold text-purple-600 mb-4 text-center">
          Welcome to Pond! 🌊
        </Text>
        <Text className="text-lg text-gray-600 text-center mb-2">
          You're signed in as:
        </Text>
        <Text className="text-base text-gray-800 text-center mb-6 font-medium">
          {user?.email}
        </Text>

        <TouchableOpacity
          className="bg-purple-600 rounded-xl py-4"
          onPress={handleSignOut}
        >
          <Text className="text-white text-center font-bold text-base">
            Sign Out
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
