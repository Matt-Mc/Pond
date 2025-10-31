import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Platform, Switch, Image, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../lib/AuthContext';
import { uploadProfileImage, deleteProfileImage } from '../lib/storage';
import { supabase } from '../lib/supabase';
import { downloadUserDataAsJson } from '../lib/dataExport';
import { isAdmin } from '../lib/admin';

interface SettingsScreenProps {
  onBack: () => void;
  onNavigateToAdminDashboard?: () => void;
}

export default function SettingsScreen({ onBack, onNavigateToAdminDashboard }: SettingsScreenProps) {
  const { user, signOut, updatePassword } = useAuth();
  const [displayName, setDisplayName] = useState(user?.user_metadata?.display_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [bio, setBio] = useState('');
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [showOwnPostsInFeed, setShowOwnPostsInFeed] = useState(false);
  const [showEmail, setShowEmail] = useState(true);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isExportingData, setIsExportingData] = useState(false);
  const [isAdminUser, setIsAdminUser] = useState(false);

  // Check admin status
  useEffect(() => {
    if (user?.id) {
      checkAdminStatus();
    }
  }, [user?.id]);

  // Load current profile data
  useEffect(() => {
    if (user?.id) {
      loadProfile();
    }
  }, [user?.id]);

  const checkAdminStatus = async () => {
    if (!user?.id) return;
    const adminStatus = await isAdmin(user.id, user.email);
    setIsAdminUser(adminStatus);
  };

  const loadProfile = async () => {
    try {
      // Load profile data (public info)
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('avatar_url, bio')
        .eq('id', user?.id)
        .single();

      if (profileError) throw profileError;

      if (profileData?.avatar_url) {
        setAvatarUrl(profileData.avatar_url);
      }
      if (profileData?.bio) {
        setBio(profileData.bio);
      }

      // Load settings data (private info)
      const { data: settingsData, error: settingsError } = await supabase
        .from('profile_settings')
        .select('show_own_posts_in_feed, show_email')
        .eq('user_id', user?.id)
        .single();

      if (settingsError) throw settingsError;

      if (settingsData?.show_own_posts_in_feed !== undefined) {
        setShowOwnPostsInFeed(settingsData.show_own_posts_in_feed);
      }
      if (settingsData?.show_email !== undefined) {
        setShowEmail(settingsData.show_email);
      }
    } catch (error) {
      console.error('Error loading profile:', error);
    }
  };

  const handleSaveProfile = async () => {
    if (!user?.id) return;

    setIsSaving(true);
    try {
      // Run all updates in parallel to ensure atomicity
      // Using Promise.allSettled to capture individual failures
      const [profileResult, settingsResult, metadataResult] = await Promise.allSettled([
        // Update profile in database (public info)
        supabase
          .from('profiles')
          .update({
            display_name: displayName,
            bio: bio,
            avatar_url: avatarUrl,
            updated_at: new Date().toISOString(),
          })
          .eq('id', user.id),
        // Update settings in database (private info)
        supabase
          .from('profile_settings')
          .update({
            show_own_posts_in_feed: showOwnPostsInFeed,
            show_email: showEmail,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', user.id),
        // Update user metadata
        supabase.auth.updateUser({
          data: { display_name: displayName }
        })
      ]);

      // Check results
      const profileError = profileResult.status === 'rejected'
        ? profileResult.reason
        : (profileResult.value as any).error;
      const settingsError = settingsResult.status === 'rejected'
        ? settingsResult.reason
        : (settingsResult.value as any).error;
      const metadataError = metadataResult.status === 'rejected'
        ? metadataResult.reason
        : (metadataResult.value as any).error;

      // If all failed, throw error
      if (profileError && settingsError && metadataError) {
        console.error('All updates failed:', { profileError, settingsError, metadataError });
        throw new Error('Failed to update profile, settings, and auth metadata');
      }

      // If any failed, warn user but don't fail completely if at least one succeeded
      if (profileError || settingsError || metadataError) {
        const failedUpdates: string[] = [];
        if (profileError) failedUpdates.push('profile database');
        if (settingsError) failedUpdates.push('settings database');
        if (metadataError) failedUpdates.push('authentication metadata');

        console.error(`Partial update failure in: ${failedUpdates.join(', ')}`, { profileError, settingsError, metadataError });

        if (Platform.OS === 'web') {
          alert(`Profile saved with warnings: ${failedUpdates.join(', ')} update failed. Some data may be inconsistent.`);
        } else {
          Alert.alert('Partial Success', `Profile saved with warnings: ${failedUpdates.join(', ')} update failed. Some data may be inconsistent.`);
        }
        return;
      }

      // All succeeded
      if (Platform.OS === 'web') {
        alert('Profile settings saved successfully!');
      } else {
        Alert.alert('Success', 'Profile settings saved successfully!');
      }
    } catch (error) {
      console.error('Error saving profile:', error);
      if (Platform.OS === 'web') {
        alert('Failed to save profile settings. Please try again.');
      } else {
        Alert.alert('Error', 'Failed to save profile settings. Please try again.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const pickImage = async () => {
    try {
      // Request permission
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        if (Platform.OS === 'web') {
          alert('Sorry, we need camera roll permissions to upload a profile picture.');
        } else {
          Alert.alert('Permission needed', 'Sorry, we need camera roll permissions to upload a profile picture.');
        }
        return;
      }

      // Launch image picker
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        await uploadImage(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Error picking image:', error);
      if (Platform.OS === 'web') {
        alert('Failed to pick image. Please try again.');
      } else {
        Alert.alert('Error', 'Failed to pick image. Please try again.');
      }
    }
  };

  const uploadImage = async (uri: string) => {
    if (!user?.id) return;

    setIsUploading(true);
    try {
      // Delete old profile picture if it exists
      if (avatarUrl) {
        try {
          await deleteProfileImage(avatarUrl, user.id);
        } catch (error) {
          console.error('Error deleting old profile picture:', error);
          // Continue with upload even if deletion fails
        }
      }

      // Upload new profile picture
      const publicUrl = await uploadProfileImage(uri, user.id);
      setAvatarUrl(publicUrl);

      if (Platform.OS === 'web') {
        alert('Profile picture uploaded! Remember to click "Save Profile" to save your changes.');
      } else {
        Alert.alert('Success', 'Profile picture uploaded! Remember to click "Save Profile" to save your changes.');
      }
    } catch (error) {
      console.error('Error uploading profile picture:', error);
      if (Platform.OS === 'web') {
        alert('Failed to upload profile picture. Please try again.');
      } else {
        Alert.alert('Error', 'Failed to upload profile picture. Please try again.');
      }
    } finally {
      setIsUploading(false);
    }
  };

  const removeProfilePicture = async () => {
    if (!user?.id || !avatarUrl) return;

    const confirmed = Platform.OS === 'web'
      ? confirm('Are you sure you want to remove your profile picture?')
      : await new Promise((resolve) => {
          Alert.alert(
            'Remove Profile Picture',
            'Are you sure you want to remove your profile picture?',
            [
              { text: 'Cancel', onPress: () => resolve(false), style: 'cancel' },
              { text: 'Remove', onPress: () => resolve(true), style: 'destructive' }
            ]
          );
        });

    if (!confirmed) return;

    setIsUploading(true);
    try {
      await deleteProfileImage(avatarUrl, user.id);
      setAvatarUrl(null);

      if (Platform.OS === 'web') {
        alert('Profile picture removed! Remember to click "Save Profile" to save your changes.');
      } else {
        Alert.alert('Success', 'Profile picture removed! Remember to click "Save Profile" to save your changes.');
      }
    } catch (error) {
      console.error('Error removing profile picture:', error);
      if (Platform.OS === 'web') {
        alert('Failed to remove profile picture. Please try again.');
      } else {
        Alert.alert('Error', 'Failed to remove profile picture. Please try again.');
      }
    } finally {
      setIsUploading(false);
    }
  };

  const getInitials = (name: string): string => {
    if (!name) return '?';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  const handleChangePassword = async () => {
    if (!newPassword || !confirmNewPassword) {
      if (Platform.OS === 'web') {
        alert('Please fill in all password fields');
      } else {
        Alert.alert('Error', 'Please fill in all password fields');
      }
      return;
    }

    if (newPassword.length < 6) {
      if (Platform.OS === 'web') {
        alert('Password must be at least 6 characters long');
      } else {
        Alert.alert('Error', 'Password must be at least 6 characters long');
      }
      return;
    }

    if (newPassword !== confirmNewPassword) {
      if (Platform.OS === 'web') {
        alert('Passwords do not match');
      } else {
        Alert.alert('Error', 'Passwords do not match');
      }
      return;
    }

    setIsChangingPassword(true);
    try {
      await updatePassword(newPassword);

      if (Platform.OS === 'web') {
        alert('Password changed successfully!');
      } else {
        Alert.alert('Success', 'Password changed successfully!');
      }

      // Reset form
      setShowPasswordChange(false);
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (error: any) {
      console.error('Error changing password:', error);
      if (Platform.OS === 'web') {
        alert('Failed to change password: ' + (error.message || 'Please try again.'));
      } else {
        Alert.alert('Error', 'Failed to change password: ' + (error.message || 'Please try again.'));
      }
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleDownloadData = async () => {
    if (!user?.id) return;

    setIsExportingData(true);
    try {
      await downloadUserDataAsJson(user.id, displayName || 'user');

      if (Platform.OS === 'web') {
        alert('Your data has been downloaded successfully!');
      } else {
        Alert.alert('Success', 'Your data has been downloaded successfully!');
      }
    } catch (error) {
      console.error('Error downloading data:', error);
      if (Platform.OS === 'web') {
        alert('Failed to download data. Please try again.');
      } else {
        Alert.alert('Error', 'Failed to download data. Please try again.');
      }
    } finally {
      setIsExportingData(false);
    }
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

          {/* Profile & Privacy Settings - Combined */}
          <View className="mb-8">
            <Text className="text-xl font-semibold text-slate-100 mb-4">Profile & Privacy</Text>

            <View className="bg-slate-800 border border-slate-600 p-4">
              {/* Profile Picture */}
              <Text className="text-slate-200 font-medium mb-3">Profile Picture</Text>
              <View className="flex-row items-center mb-4">
                {/* Avatar Display */}
                <View className="w-20 h-20 rounded-full bg-teal-600 items-center justify-center mr-4 overflow-hidden">
                  {avatarUrl ? (
                    <Image
                      source={{ uri: avatarUrl }}
                      className="w-full h-full"
                      style={{ resizeMode: 'cover' }}
                    />
                  ) : (
                    <Text className="text-white text-2xl font-bold">
                      {getInitials(displayName)}
                    </Text>
                  )}
                </View>

                {/* Upload/Remove Buttons */}
                <View className="flex-1">
                  <TouchableOpacity
                    onPress={pickImage}
                    disabled={isUploading}
                    className="bg-slate-700 border border-slate-600 px-4 py-2 mb-2"
                  >
                    {isUploading ? (
                      <View className="flex-row items-center justify-center">
                        <ActivityIndicator size="small" color="#14b8a6" />
                        <Text className="text-slate-200 text-center font-medium text-sm ml-2">Uploading...</Text>
                      </View>
                    ) : (
                      <Text className="text-slate-200 text-center font-medium text-sm">
                        {avatarUrl ? 'Change Picture' : 'Upload Picture'}
                      </Text>
                    )}
                  </TouchableOpacity>

                  {avatarUrl && !isUploading && (
                    <TouchableOpacity
                      onPress={removeProfilePicture}
                      className="bg-slate-700 border border-slate-600 px-4 py-2"
                    >
                      <Text className="text-red-400 text-center font-medium text-sm">Remove Picture</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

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

              <Text className="text-slate-200 font-medium mb-2">Bio</Text>
              <TextInput
                className="border border-slate-600 bg-slate-900 px-3 py-2 text-base text-slate-200 mb-6"
                placeholder="Tell us about yourself..."
                placeholderTextColor="#94a3b8"
                value={bio}
                onChangeText={setBio}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                maxLength={200}
              />
              <Text className="text-slate-400 text-xs mb-6 -mt-4">
                {bio.length}/200 characters
              </Text>

              {/* Privacy Settings */}
              <View className="border-t border-slate-700 pt-4 mb-4">
                <Text className="text-slate-200 font-semibold mb-3 text-base">Privacy Settings</Text>

                <View className="flex-row items-center justify-between mb-4">
                  <View className="flex-1 mr-4">
                    <Text className="text-slate-200 font-medium mb-1">Show Email on Profile</Text>
                    <Text className="text-slate-400 text-sm">Display your email address on your profile</Text>
                  </View>
                  <Switch
                    value={showEmail}
                    onValueChange={setShowEmail}
                    trackColor={{ false: '#475569', true: '#14b8a6' }}
                    thumbColor={showEmail ? '#fff' : '#cbd5e1'}
                  />
                </View>
              </View>

              {/* Feed Settings */}
              <View className="border-t border-slate-700 pt-4 mb-4">
                <Text className="text-slate-200 font-semibold mb-3 text-base">Feed Settings</Text>

                <View className="flex-row items-center justify-between">
                  <View className="flex-1 mr-4">
                    <Text className="text-slate-200 font-medium mb-1">Show My Posts in Feed</Text>
                    <Text className="text-slate-400 text-sm">Include your own posts in your feed</Text>
                  </View>
                  <Switch
                    value={showOwnPostsInFeed}
                    onValueChange={setShowOwnPostsInFeed}
                    trackColor={{ false: '#475569', true: '#14b8a6' }}
                    thumbColor={showOwnPostsInFeed ? '#fff' : '#cbd5e1'}
                  />
                </View>
              </View>

              {/* Notification Settings */}
              <View className="border-t border-slate-700 pt-4 mb-6">
                <Text className="text-slate-200 font-semibold mb-3 text-base">Notifications</Text>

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

                <View className="flex-row items-center justify-between">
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

              {/* Save Button at Bottom */}
              <TouchableOpacity
                onPress={handleSaveProfile}
                disabled={isSaving}
                className="bg-teal-600 border border-teal-600 px-4 py-3"
              >
                {isSaving ? (
                  <View className="flex-row items-center justify-center">
                    <ActivityIndicator size="small" color="#ffffff" />
                    <Text className="text-white text-center font-semibold text-base ml-2">Saving Changes...</Text>
                  </View>
                ) : (
                  <Text className="text-white text-center font-semibold text-base">Save Changes</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Security Section */}
          <View className="mb-8">
            <Text className="text-xl font-semibold text-slate-100 mb-4">Security</Text>

            <View className="bg-slate-800 border border-slate-600 p-4">
              <TouchableOpacity
                onPress={() => setShowPasswordChange(!showPasswordChange)}
                className="py-3 border-b border-slate-700"
              >
                <Text className="text-slate-200 text-base">Change Password</Text>
              </TouchableOpacity>

              {showPasswordChange && (
                <View className="py-4 border-b border-slate-700">
                  <Text className="text-slate-200 font-medium mb-2">New Password</Text>
                  <TextInput
                    className="border border-slate-600 bg-slate-900 px-3 py-2 text-base text-slate-200 mb-4"
                    placeholder="Enter new password"
                    placeholderTextColor="#94a3b8"
                    value={newPassword}
                    onChangeText={setNewPassword}
                    secureTextEntry
                    editable={!isChangingPassword}
                  />

                  <Text className="text-slate-200 font-medium mb-2">Confirm New Password</Text>
                  <TextInput
                    className="border border-slate-600 bg-slate-900 px-3 py-2 text-base text-slate-200 mb-4"
                    placeholder="Confirm new password"
                    placeholderTextColor="#94a3b8"
                    value={confirmNewPassword}
                    onChangeText={setConfirmNewPassword}
                    secureTextEntry
                    editable={!isChangingPassword}
                  />

                  <View className="flex-row gap-2">
                    <TouchableOpacity
                      onPress={handleChangePassword}
                      disabled={isChangingPassword}
                      className="flex-1 bg-teal-600 border border-teal-600 px-4 py-2"
                    >
                      {isChangingPassword ? (
                        <View className="flex-row items-center justify-center">
                          <ActivityIndicator size="small" color="#ffffff" />
                          <Text className="text-white text-center font-medium text-sm ml-2">Changing...</Text>
                        </View>
                      ) : (
                        <Text className="text-white text-center font-medium text-sm">Update Password</Text>
                      )}
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => {
                        setShowPasswordChange(false);
                        setNewPassword('');
                        setConfirmNewPassword('');
                      }}
                      disabled={isChangingPassword}
                      className="flex-1 border border-slate-600 px-4 py-2"
                    >
                      <Text className="text-slate-200 text-center font-medium text-sm">Cancel</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              <TouchableOpacity
                onPress={signOut}
                className="py-3"
              >
                <Text className="text-teal-400 text-base">Sign Out</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Admin Section - Only visible to admins */}
          {isAdminUser && onNavigateToAdminDashboard && (
            <View className="mb-8">
              <Text className="text-xl font-semibold text-teal-400 mb-4">Admin</Text>

              <View className="bg-slate-800 border border-teal-600 p-4">
                <TouchableOpacity
                  onPress={onNavigateToAdminDashboard}
                  className="py-3"
                >
                  <View className="flex-row items-center justify-between">
                    <View className="flex-1">
                      <Text className="text-teal-400 text-base font-medium">Admin Dashboard</Text>
                      <Text className="text-slate-400 text-sm mt-1">
                        View platform metrics and statistics
                      </Text>
                    </View>
                    <Text className="text-teal-400 text-lg">→</Text>
                  </View>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Data & Privacy Section */}
          <View className="mb-8">
            <Text className="text-xl font-semibold text-slate-100 mb-4">Data & Privacy</Text>

            <View className="bg-slate-800 border border-slate-600 p-4">
              <TouchableOpacity
                onPress={handleDownloadData}
                disabled={isExportingData}
                className="py-3"
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-1">
                    <Text className="text-slate-200 text-base font-medium">Download Your Data</Text>
                    <Text className="text-slate-400 text-sm mt-1">
                      Export all your personal data (profile, posts, reactions, friendships)
                    </Text>
                  </View>
                  {isExportingData && (
                    <ActivityIndicator size="small" color="#14b8a6" className="ml-2" />
                  )}
                </View>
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
