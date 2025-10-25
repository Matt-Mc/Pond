import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Platform, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../lib/AuthContext';

interface SettingsScreenProps {
  onBack: () => void;
}

export default function SettingsScreen({ onBack }: SettingsScreenProps) {
  const { user, signOut } = useAuth();
  const [displayName, setDisplayName] = useState(user?.user_metadata?.display_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [privateAccount, setPrivateAccount] = useState(false);

  const handleSaveProfile = () => {
    // TODO: Implement profile update
    console.log('Save profile:', { displayName, email });
    alert('Profile settings saved! (Not yet connected to backend)');
  };

  const handleChangePassword = () => {
    // TODO: Implement password change
    console.log('Change password');
    alert('Password change coming soon!');
  };

  const handleDeleteAccount = () => {
    // TODO: Implement account deletion with confirmation
    console.log('Delete account');
    if (confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
      alert('Account deletion coming soon!');
    }
  };

  const Container = Platform.OS === 'web' ? View : SafeAreaView;

  return (
    <Container className="flex-1 bg-slate-900">
      {/* Header with back button */}
      <View className="bg-slate-800 border-b border-slate-700 py-3 px-4">
        <TouchableOpacity onPress={onBack} className="flex-row items-center">
          <Text className="text-teal-400 text-lg mr-2">←</Text>
          <Text className="text-teal-400 text-base">Back to Profile</Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1">
        <View className="w-full max-w-3xl mx-auto px-4 py-6">
          <Text className="text-2xl font-bold text-slate-100 mb-8">Account Settings</Text>

          {/* Profile Settings Section */}
          <View className="mb-8">
            <Text className="text-xl font-semibold text-slate-100 mb-4">Profile</Text>

            <View className="bg-slate-800 border border-slate-600 p-4 mb-4">
              <Text className="text-slate-200 font-medium mb-2">Display Name</Text>
              <TextInput
                className="border border-slate-600 bg-slate-900 px-3 py-2 text-base text-slate-200 mb-4"
                placeholder="Your display name"
                placeholderTextColor="#94a3b8"
                value={displayName}
                onChangeText={setDisplayName}
              />

              <Text className="text-slate-200 font-medium mb-2">Email</Text>
              <TextInput
                className="border border-slate-600 bg-slate-900 px-3 py-2 text-base text-slate-200 mb-4"
                placeholder="your@email.com"
                placeholderTextColor="#94a3b8"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
              />

              <TouchableOpacity
                onPress={handleSaveProfile}
                className="bg-teal-600 border border-teal-600 px-4 py-2"
              >
                <Text className="text-white text-center font-semibold text-sm">Save Profile</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Privacy Settings Section */}
          <View className="mb-8">
            <Text className="text-xl font-semibold text-slate-100 mb-4">Privacy</Text>

            <View className="bg-slate-800 border border-slate-600 p-4">
              <View className="flex-row items-center justify-between mb-4">
                <View className="flex-1 mr-4">
                  <Text className="text-slate-200 font-medium mb-1">Private Account</Text>
                  <Text className="text-slate-400 text-sm">Only approved followers can see your posts</Text>
                </View>
                <Switch
                  value={privateAccount}
                  onValueChange={setPrivateAccount}
                  trackColor={{ false: '#475569', true: '#14b8a6' }}
                  thumbColor={privateAccount ? '#fff' : '#cbd5e1'}
                />
              </View>
            </View>
          </View>

          {/* Notification Settings Section */}
          <View className="mb-8">
            <Text className="text-xl font-semibold text-slate-100 mb-4">Notifications</Text>

            <View className="bg-slate-800 border border-slate-600 p-4">
              <View className="flex-row items-center justify-between mb-4">
                <View className="flex-1 mr-4">
                  <Text className="text-slate-200 font-medium mb-1">Push Notifications</Text>
                  <Text className="text-slate-400 text-sm">Receive notifications on this device</Text>
                </View>
                <Switch
                  value={notificationsEnabled}
                  onValueChange={setNotificationsEnabled}
                  trackColor={{ false: '#475569', true: '#14b8a6' }}
                  thumbColor={notificationsEnabled ? '#fff' : '#cbd5e1'}
                />
              </View>

              <View className="flex-row items-center justify-between border-t border-slate-700 pt-4">
                <View className="flex-1 mr-4">
                  <Text className="text-slate-200 font-medium mb-1">Email Notifications</Text>
                  <Text className="text-slate-400 text-sm">Receive updates via email</Text>
                </View>
                <Switch
                  value={emailNotifications}
                  onValueChange={setEmailNotifications}
                  trackColor={{ false: '#475569', true: '#14b8a6' }}
                  thumbColor={emailNotifications ? '#fff' : '#cbd5e1'}
                />
              </View>
            </View>
          </View>

          {/* Security Section */}
          <View className="mb-8">
            <Text className="text-xl font-semibold text-slate-100 mb-4">Security</Text>

            <View className="bg-slate-800 border border-slate-600 p-4">
              <TouchableOpacity
                onPress={handleChangePassword}
                className="py-3 border-b border-slate-700"
              >
                <Text className="text-slate-200 text-base">Change Password</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={signOut}
                className="py-3"
              >
                <Text className="text-teal-400 text-base">Sign Out</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Danger Zone Section */}
          <View className="mb-8">
            <Text className="text-xl font-semibold text-red-400 mb-4">Danger Zone</Text>

            <View className="bg-slate-800 border border-red-600 p-4">
              <TouchableOpacity
                onPress={handleDeleteAccount}
                className="py-2"
              >
                <Text className="text-red-400 text-base font-semibold">Delete Account</Text>
                <Text className="text-slate-400 text-sm mt-1">
                  Permanently delete your account and all your data
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* App Info */}
          <View className="items-center py-6">
            <Text className="text-slate-500 text-sm mb-1">Pond v1.0.0</Text>
            <Text className="text-slate-600 text-xs">Slow Social Media</Text>
          </View>
        </View>
      </ScrollView>
    </Container>
  );
}
