import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, Linking, Platform } from 'react-native';
import Avatar from '../components/Avatar';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import QRCode from 'react-native-qrcode-svg';
import { useAuth } from '../lib/AuthContext';
import LoadingFrog from '../components/LoadingFrog';
import { uploadProfileImage, deleteProfileImage } from '../lib/storage';
import { supabase } from '../lib/supabase';
import { downloadUserDataAsJson } from '../lib/dataExport';
import { showConfirm } from '../lib/alerts';
import { isAdmin } from '../lib/admin';
import { useToast } from '../lib/ToastContext';
import { ScreenProps } from '../navigation/types';
// Gluestack UI components
import { Button, ButtonText } from '@/components/ui/button';
import { Input, InputField } from '@/components/ui/input';
import { Textarea, TextareaInput } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { FormControl, FormControlLabel, FormControlLabelText } from '@/components/ui/form-control';

export default function SettingsScreen({ navigation }: ScreenProps<'Settings'>) {
  const { user, signOut, updatePassword } = useAuth();
  const toast = useToast();
  const [displayName, setDisplayName] = useState(user?.user_metadata?.display_name || '');
  const [originalDisplayName, setOriginalDisplayName] = useState(user?.user_metadata?.display_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [bio, setBio] = useState('');
  const [showOwnPostsInFeed, setShowOwnPostsInFeed] = useState(false);
  const [showEmail, setShowEmail] = useState(true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [notifyFriendRequests, setNotifyFriendRequests] = useState(true);
  const [notifyComments, setNotifyComments] = useState(true);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isExportingData, setIsExportingData] = useState(false);
  const [isAdminUser, setIsAdminUser] = useState(false);

  // 2FA states
  const [has2FA, setHas2FA] = useState(false);
  const [show2FASetup, setShow2FASetup] = useState(false);
  const [totpUri, setTotpUri] = useState<string | null>(null);
  const [totpSecret, setTotpSecret] = useState<string | null>(null);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [isEnrolling2FA, setIsEnrolling2FA] = useState(false);
  const [isVerifying2FA, setIsVerifying2FA] = useState(false);
  const [isDisabling2FA, setIsDisabling2FA] = useState(false);
  const [isLoading2FA, setIsLoading2FA] = useState(false);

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

  // Check 2FA status
  useEffect(() => {
    if (user?.id) {
      check2FAStatus();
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
        .select('avatar_url, bio, display_name')
        .eq('id', user?.id)
        .single();

      if (profileError) {
        console.error('Profile load error:', profileError);
        // Don't throw - allow settings to load even if profile fails
      } else {
        if (profileData?.avatar_url) {
          setAvatarUrl(profileData.avatar_url);
        }
        if (profileData?.bio) {
          setBio(profileData.bio);
        }
        if (profileData?.display_name) {
          setDisplayName(profileData.display_name);
          setOriginalDisplayName(profileData.display_name);
        }
      }

      // Load settings data (private info)
      const { data: settingsData, error: settingsError } = await supabase
        .from('profile_settings')
        .select('show_own_posts_in_feed, show_email, notifications_enabled, notify_friend_requests, notify_comments')
        .eq('user_id', user?.id)
        .single();

      if (settingsError) {
        console.error('Settings load error:', settingsError);
        // Don't throw - use defaults if settings fail
      } else {
        if (settingsData?.show_own_posts_in_feed !== undefined) {
          setShowOwnPostsInFeed(settingsData.show_own_posts_in_feed);
        }
        if (settingsData?.show_email !== undefined) {
          setShowEmail(settingsData.show_email);
        }
        if (settingsData?.notifications_enabled !== undefined) {
          setNotificationsEnabled(settingsData.notifications_enabled);
        }
        if (settingsData?.notify_friend_requests !== undefined) {
          setNotifyFriendRequests(settingsData.notify_friend_requests);
        }
        if (settingsData?.notify_comments !== undefined) {
          setNotifyComments(settingsData.notify_comments);
        }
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

      // Build array of update promises
      const updates: Promise<any>[] = [
        // Update profile in database (public info)
        supabase
          .from('profiles')
          .update({
            display_name: displayName,
            bio: bio,
            avatar_url: avatarUrl,
            updated_at: new Date().toISOString(),
          })
          .eq('id', user.id) as any,
        // Update settings in database (private info)
        supabase
          .from('profile_settings')
          .update({
            show_own_posts_in_feed: showOwnPostsInFeed,
            show_email: showEmail,
            notifications_enabled: notificationsEnabled,
            notify_friend_requests: notifyFriendRequests,
            notify_comments: notifyComments,
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', user.id) as any
      ];

      // Only update auth metadata if display name actually changed
      if (displayName !== originalDisplayName) {
        updates.push(
          supabase.auth.updateUser({
            data: { display_name: displayName }
          })
        );
      }

      const results = await Promise.allSettled(updates);
      const profileResult = results[0];
      const settingsResult = results[1];
      const metadataResult = results[2]; // May be undefined if display name didn't change

      // Check results
      const profileError = profileResult.status === 'rejected'
        ? profileResult.reason
        : (profileResult.value as any).error;
      const settingsError = settingsResult.status === 'rejected'
        ? settingsResult.reason
        : (settingsResult.value as any).error;
      const metadataError = metadataResult && metadataResult.status === 'rejected'
        ? metadataResult.reason
        : metadataResult ? (metadataResult.value as any).error : null;

      // Log all results for debugging
      console.log('Profile result:', profileResult);
      console.log('Settings result:', settingsResult);
      if (metadataResult) {
        console.log('Metadata result:', metadataResult);
      } else {
        console.log('Metadata update skipped (display name unchanged)');
      }

      // If all required updates failed, throw error (metadata is optional)
      if (profileError && settingsError) {
        console.error('All updates failed:');
        console.error('Profile error:', profileError);
        console.error('Settings error:', settingsError);
        if (metadataError) {
          console.error('Metadata error:', metadataError);
        }
        throw new Error('Failed to update profile and settings');
      }

      // If any failed, warn user but don't fail completely if at least one succeeded
      if (profileError || settingsError || metadataError) {
        const failedUpdates: string[] = [];
        if (profileError) {
          failedUpdates.push('profile database');
          console.error('Profile update error:', profileError);
        }
        if (settingsError) {
          failedUpdates.push('settings database');
          console.error('Settings update error:', settingsError);
        }
        if (metadataError) {
          failedUpdates.push('authentication metadata');
          console.error('Metadata update error:', metadataError);
        }

        const errorMessage = `Profile saved with warnings: ${failedUpdates.join(', ')} update failed. ${profileError?.message === 'Request timeout' || settingsError?.message === 'Request timeout' || metadataError?.message === 'Request timeout'
          ? 'Request timed out - please check your connection and try again.'
          : 'Some data may be inconsistent.'
          }`;

        toast.showWarning(errorMessage);
        return;
      }

      // All succeeded
      // Update original display name for future comparisons
      setOriginalDisplayName(displayName);

      toast.showSuccess('Profile settings saved successfully!');
    } catch (error) {
      console.error('Error saving profile:', error);
      toast.showError('Failed to save profile settings. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const pickImage = async () => {
    try {
      // Request permission
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        toast.showWarning('Sorry, we need camera roll permissions to upload a profile picture.');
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
      toast.showError('Failed to pick image. Please try again.');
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

      toast.showSuccess('Profile picture uploaded! Remember to click "Save Profile" to save your changes.');
    } catch (error) {
      console.error('Error uploading profile picture:', error);
      toast.showError('Failed to upload profile picture. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const removeProfilePicture = async () => {
    if (!user?.id || !avatarUrl) return;

    const confirmed = await showConfirm(
      'Remove Profile Picture',
      'Are you sure you want to remove your profile picture?'
    );

    if (!confirmed) return;

    setIsUploading(true);
    try {
      await deleteProfileImage(avatarUrl, user.id);
      setAvatarUrl(null);

      toast.showSuccess('Profile picture removed! Remember to click "Save Profile" to save your changes.');
    } catch (error) {
      console.error('Error removing profile picture:', error);
      toast.showError('Failed to remove profile picture. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!newPassword || !confirmNewPassword) {
      toast.showError('Please fill in all password fields');
      return;
    }

    if (newPassword.length < 6) {
      toast.showError('Password must be at least 6 characters long');
      return;
    }

    if (newPassword !== confirmNewPassword) {
      toast.showError('Passwords do not match');
      return;
    }

    setIsChangingPassword(true);
    try {
      await updatePassword(newPassword);

      toast.showSuccess('Password changed successfully!');

      // Reset form
      setShowPasswordChange(false);
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (error: any) {
      console.error('Error changing password:', error);
      toast.showError('Failed to change password: ' + (error.message || 'Please try again.'));
    } finally {
      setIsChangingPassword(false);
    }
  };

  const handleDownloadData = async () => {
    if (!user?.id) return;

    setIsExportingData(true);
    try {
      await downloadUserDataAsJson(user.id, displayName || 'user');

      toast.showSuccess('Your data has been downloaded successfully!');
    } catch (error) {
      console.error('Error downloading data:', error);
      toast.showError('Failed to download data. Please try again.');
    } finally {
      setIsExportingData(false);
    }
  };

  const handleClearCache = async () => {
    const confirmed = await showConfirm(
      'Clear Cache & Storage?',
      'This will clear all cached data and reload the app. You will remain logged in. Use this if you\'re experiencing issues.'
    );

    if (!confirmed) return;

    try {
      // Clear localStorage (settings, PWA dismissals, etc.)
      if (typeof localStorage !== 'undefined') {
        localStorage.clear();
      }

      // Clear sessionStorage (session-specific data)
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.clear();
      }

      // Clear service worker caches (PWA offline data)
      if (Platform.OS === 'web' && 'caches' in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames.map(name => caches.delete(name)));
      }

      toast.showSuccess('Cache cleared! Reloading app...');

      // Reload the app after a short delay
      setTimeout(() => {
        if (Platform.OS === 'web') {
          window.location.reload();
        }
      }, 1000);
    } catch (error) {
      console.error('Error clearing cache:', error);
      toast.showError('Failed to clear cache. Please try again.');
    }
  };

  const handleDeleteAccount = () => {
    // TODO: Implement account deletion with confirmation
    console.log('Delete account');
    if (confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
      toast.showInfo('Account deletion coming soon!');
    }
  };

  // 2FA Functions
  const check2FAStatus = async () => {
    try {
      setIsLoading2FA(true);
      const { data, error } = await supabase.auth.mfa.listFactors();

      if (error) throw error;

      // Check if user has any verified TOTP factors
      const totpFactors = data?.totp || [];
      const hasVerifiedFactor = totpFactors.some(factor => factor.status === 'verified');

      setHas2FA(hasVerifiedFactor);
    } catch (error) {
      console.error('Error checking 2FA status:', error);
    } finally {
      setIsLoading2FA(false);
    }
  };

  const handleStart2FAEnrollment = async () => {
    setIsEnrolling2FA(true);
    try {
      // First, clean up any unverified factors (from previous cancelled attempts)
      const { data: existingFactors, error: listError } = await supabase.auth.mfa.listFactors();

      if (!listError && existingFactors?.totp) {
        const unverifiedFactors = existingFactors.totp.filter(factor => factor.status === 'unverified');

        // Remove all unverified factors
        for (const factor of unverifiedFactors) {
          try {
            await supabase.auth.mfa.unenroll({ factorId: factor.id });
          } catch (err) {
            // Silently continue if cleanup fails
          }
        }
      }

      // Now enroll a new factor
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: `${displayName || 'User'}'s Authenticator`,
      });

      if (error) throw error;

      if (data) {
        setTotpUri(data.totp.uri);
        setTotpSecret(data.totp.secret);
        setFactorId(data.id);
        setShow2FASetup(true);
      }
    } catch (error: any) {
      console.error('Error enrolling in 2FA:', error);
      toast.showError('Failed to start 2FA enrollment: ' + (error.message || 'Please try again.'));
    } finally {
      setIsEnrolling2FA(false);
    }
  };

  const handleVerify2FA = async () => {
    if (!verificationCode || !factorId) {
      toast.showError('Please enter the verification code from your authenticator app');
      return;
    }

    setIsVerifying2FA(true);
    try {
      const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
        factorId,
      });

      if (challengeError) throw challengeError;

      const { data: verifyData, error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challengeData.id,
        code: verificationCode,
      });

      if (verifyError) throw verifyError;

      // Success!
      toast.showSuccess('Two-factor authentication has been enabled successfully!');

      // Reset state and refresh 2FA status
      setShow2FASetup(false);
      setVerificationCode('');
      setTotpUri(null);
      setTotpSecret(null);
      setFactorId(null);
      await check2FAStatus();
    } catch (error: any) {
      console.error('Error verifying 2FA code:', error);
      toast.showError('Invalid verification code. Please try again.');
    } finally {
      setIsVerifying2FA(false);
    }
  };

  const handleDisable2FA = async () => {
    const confirmed = await showConfirm(
      'Disable 2FA',
      'Are you sure you want to disable two-factor authentication? This will make your account less secure.'
    );

    if (!confirmed) return;

    setIsDisabling2FA(true);
    try {
      // Get all factors
      const { data: factorsData, error: listError } = await supabase.auth.mfa.listFactors();

      if (listError) throw listError;

      // Unenroll all TOTP factors
      const totpFactors = factorsData?.totp || [];

      for (const factor of totpFactors) {
        await supabase.auth.mfa.unenroll({
          factorId: factor.id,
        });
      }

      toast.showSuccess('Two-factor authentication has been disabled.');

      await check2FAStatus();
    } catch (error: any) {
      console.error('Error disabling 2FA:', error);
      toast.showError('Failed to disable 2FA: ' + (error.message || 'Please try again.'));
    } finally {
      setIsDisabling2FA(false);
    }
  };

  const handleCancel2FASetup = async () => {
    // Unenroll the unverified factor to avoid half-configured state
    if (factorId) {
      try {
        await supabase.auth.mfa.unenroll({ factorId });
      } catch (error) {
        // Silently continue if unenroll fails
      }
    }

    // Reset UI state
    setShow2FASetup(false);
    setVerificationCode('');
    setTotpUri(null);
    setTotpSecret(null);
    setFactorId(null);

    // Refresh 2FA status
    await check2FAStatus();
  };

  const Container = Platform.OS === 'web' ? View : SafeAreaView;

  return (
    <Container className="flex-1 bg-pond-page">
      {/* Header with back button */}
      <View className="bg-pond-surface border-b border-pond-sand/30 py-3 px-4">
        <TouchableOpacity onPress={() => navigation.goBack()} className="flex-row items-center">
          <Text className="text-pond-accent text-lg mr-2">←</Text>
          <Text className="text-pond-accent text-base">Back to Profile</Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1">
        <View className="w-full max-w-3xl mx-auto px-4 py-6">
          <Text className="text-3xl font-heading font-bold text-pond-text mb-8">Account Settings</Text>

          {/* Profile & Privacy Settings - Combined */}
          <View className="mb-8">
            <Text className="text-2xl font-heading font-semibold text-pond-text mb-4">Profile & Privacy</Text>

            <View className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-6 shadow-soft-xs">
              {/* Profile Picture */}
              <Text className="text-pond-text font-medium mb-3">Profile Picture</Text>
              <View className="flex-row items-center mb-4">
                {/* Avatar Display */}
                <Avatar avatarUrl={avatarUrl} displayName={displayName} size="lg" className="mr-4" />

                {/* Upload/Remove Buttons */}
                <View className="flex-1">
                  <TouchableOpacity
                    onPress={pickImage}
                    disabled={isUploading}
                    className="bg-pond-sand/20 border border-pond-sand/50 px-4 py-2 mb-2 rounded-full"
                  >
                    {isUploading ? (
                      <View className="flex-row items-center justify-center">
                        <LoadingFrog size={40} showQuote={false} message="Uploading..." />
                      </View>
                    ) : (
                      <Text className="text-pond-text text-center font-medium text-sm">
                        {avatarUrl ? 'Change Picture' : 'Upload Picture'}
                      </Text>
                    )}
                  </TouchableOpacity>

                  {avatarUrl && !isUploading && (
                    <TouchableOpacity
                      onPress={removeProfilePicture}
                      className="bg-red-50 border border-red-100 px-4 py-2 rounded-full"
                    >
                      <Text className="text-red-400 text-center font-medium text-sm">Remove Picture</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              <FormControl className="mb-4">
                <FormControlLabel>
                  <FormControlLabelText className="text-pond-text font-medium">Display Name</FormControlLabelText>
                </FormControlLabel>
                <Input className="border-pond-sand bg-pond-page">
                  <InputField
                    placeholder="Your display name"
                    value={displayName}
                    onChangeText={setDisplayName}
                    className="text-pond-text"
                  />
                </Input>
              </FormControl>

              <FormControl className="mb-4">
                <FormControlLabel>
                  <FormControlLabelText className="text-pond-text font-medium">Email</FormControlLabelText>
                </FormControlLabel>
                <Input className="border-pond-sand bg-pond-page">
                  <InputField
                    placeholder="your@email.com"
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    className="text-pond-text"
                  />
                </Input>
              </FormControl>

              <FormControl className="mb-2">
                <FormControlLabel>
                  <FormControlLabelText className="text-pond-text font-medium">Bio</FormControlLabelText>
                </FormControlLabel>
                <Textarea className="border-pond-sand bg-pond-page">
                  <TextareaInput
                    placeholder="Tell us about yourself..."
                    value={bio}
                    onChangeText={setBio}
                    maxLength={200}
                    className="text-pond-text min-h-[80px]"
                  />
                </Textarea>
              </FormControl>
              <Text className="text-pond-subtext text-xs mb-6 text-right">
                {bio.length}/200 characters
              </Text>

              {/* Privacy Settings */}
              <View className="border-t border-pond-sand/30 pt-4 mb-4">
                <Text className="text-pond-text font-semibold mb-3 text-base">Privacy Settings</Text>

                <View className="flex-row items-center justify-between mb-4">
                  <View className="flex-1 mr-4">
                    <Text className="text-pond-text font-medium mb-1">Show Email on Profile</Text>
                    <Text className="text-pond-subtext text-sm">Display your email address on your profile</Text>
                  </View>
                  <Switch
                    value={showEmail}
                    onValueChange={setShowEmail}
                    trackColor={{ false: '#E1E5E2', true: '#3A6B58' }}
                    thumbColor={'#fff'}
                  />
                </View>
              </View>

              {/* Feed Settings */}
              <View className="border-t border-pond-sand/30 pt-4 mb-6">
                <Text className="text-pond-text font-semibold mb-3 text-base">Feed Settings</Text>

                <View className="flex-row items-center justify-between">
                  <View className="flex-1 mr-4">
                    <Text className="text-pond-text font-medium mb-1">Show My Posts in Feed</Text>
                    <Text className="text-pond-subtext text-sm">Include your own posts in your feed</Text>
                  </View>
                  <Switch
                    value={showOwnPostsInFeed}
                    onValueChange={setShowOwnPostsInFeed}
                    trackColor={{ false: '#E1E5E2', true: '#3A6B58' }}
                    thumbColor={'#fff'}
                  />
                </View>
              </View>

              {/* Notification Settings */}
              <View className="border-t border-pond-sand/30 pt-4 mb-6">
                <Text className="text-pond-text font-semibold mb-3 text-base">Notification Settings</Text>

                <View className="flex-row items-center justify-between mb-4">
                  <View className="flex-1 mr-4">
                    <Text className="text-pond-text font-medium mb-1">Enable Notifications</Text>
                    <Text className="text-pond-subtext text-sm">Turn on notifications for Pond</Text>
                  </View>
                  <Switch
                    value={notificationsEnabled}
                    onValueChange={setNotificationsEnabled}
                    trackColor={{ false: '#E1E5E2', true: '#3A6B58' }}
                    thumbColor={'#fff'}
                  />
                </View>

                {/* Individual Toggles (disabled if global is off) */}
                <View className={`pl-4 border-l-2 border-pond-sand/30 ${!notificationsEnabled ? 'opacity-50' : ''}`}>
                  <View className="flex-row items-center justify-between mb-4">
                    <View className="flex-1 mr-4">
                      <Text className="text-pond-text font-medium mb-1">Friend Requests</Text>
                      <Text className="text-pond-subtext text-sm">When someone sends or accepts a friend request</Text>
                    </View>
                    <Switch
                      value={notifyFriendRequests}
                      onValueChange={setNotifyFriendRequests}
                      disabled={!notificationsEnabled}
                      trackColor={{ false: '#E1E5E2', true: '#3A6B58' }}
                      thumbColor={'#fff'}
                    />
                  </View>

                  <View className="flex-row items-center justify-between">
                    <View className="flex-1 mr-4">
                      <Text className="text-pond-text font-medium mb-1">Comments</Text>
                      <Text className="text-pond-subtext text-sm">When someone comments on your posts</Text>
                    </View>
                    <Switch
                      value={notifyComments}
                      onValueChange={setNotifyComments}
                      disabled={!notificationsEnabled}
                      trackColor={{ false: '#E1E5E2', true: '#3A6B58' }}
                      thumbColor={'#fff'}
                    />
                  </View>
                </View>
              </View>

              {/* Save Button at Bottom */}
              <Button
                onPress={handleSaveProfile}
                isDisabled={isSaving}
                className="bg-primary-500 rounded-full"
              >
                {isSaving ? (
                  <View className="flex-row items-center justify-center">
                    <LoadingFrog size={20} showQuote={false} message="" />
                    <ButtonText className="text-white font-semibold text-base ml-2">Saving Changes...</ButtonText>
                  </View>
                ) : (
                  <ButtonText className="text-white font-semibold text-base">Save Changes</ButtonText>
                )}
              </Button>
            </View>
          </View>


          {/* Security Section */}
          <View className="mb-8">
            <Text className="text-2xl font-heading font-semibold text-pond-text mb-4">Security</Text>

            <View className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-6 shadow-soft-xs">
              <TouchableOpacity
                onPress={() => setShowPasswordChange(!showPasswordChange)}
                className="py-3 border-b border-pond-sand/30"
              >
                <Text className="text-pond-text text-base">Change Password</Text>
              </TouchableOpacity>

              {showPasswordChange && (
                <View className="py-4 border-b border-pond-sand/30">
                  <FormControl className="mb-4">
                    <FormControlLabel>
                      <FormControlLabelText className="text-pond-text font-medium">New Password</FormControlLabelText>
                    </FormControlLabel>
                    <Input className="border-pond-sand bg-pond-page">
                      <InputField
                        placeholder="Enter new password"
                        value={newPassword}
                        onChangeText={setNewPassword}
                        secureTextEntry
                        editable={!isChangingPassword}
                        className="text-pond-text"
                      />
                    </Input>
                  </FormControl>

                  <FormControl className="mb-4">
                    <FormControlLabel>
                      <FormControlLabelText className="text-pond-text font-medium">Confirm New Password</FormControlLabelText>
                    </FormControlLabel>
                    <Input className="border-pond-sand bg-pond-page">
                      <InputField
                        placeholder="Confirm new password"
                        value={confirmNewPassword}
                        onChangeText={setConfirmNewPassword}
                        secureTextEntry
                        editable={!isChangingPassword}
                        className="text-pond-text"
                      />
                    </Input>
                  </FormControl>

                  <View className="flex-row gap-2">
                    <Button
                      onPress={handleChangePassword}
                      isDisabled={isChangingPassword}
                      className="flex-1 bg-primary-500 rounded-full"
                    >
                      {isChangingPassword ? (
                        <View className="flex-row items-center justify-center">
                          <LoadingFrog size={20} showQuote={false} message="" />
                          <ButtonText className="text-white font-medium text-sm ml-2">Changing...</ButtonText>
                        </View>
                      ) : (
                        <ButtonText className="text-white font-medium text-sm">Update Password</ButtonText>
                      )}
                    </Button>

                    <Button
                      onPress={() => {
                        setShowPasswordChange(false);
                        setNewPassword('');
                        setConfirmNewPassword('');
                      }}
                      isDisabled={isChangingPassword}
                      variant="outline"
                      className="flex-1 border-outline-200 rounded-full"
                    >
                      <ButtonText className="text-pond-text font-medium text-sm">Cancel</ButtonText>
                    </Button>
                  </View>
                </View>
              )}

              {/* Two-Factor Authentication */}
              <TouchableOpacity
                onPress={() => {
                  if (has2FA) {
                    handleDisable2FA();
                  } else {
                    handleStart2FAEnrollment();
                  }
                }}
                disabled={isEnrolling2FA || isDisabling2FA || isLoading2FA}
                className="py-3 border-b border-pond-sand/30"
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-1">
                    <Text className="text-pond-text text-base font-medium">Two-Factor Authentication</Text>
                    <Text className="text-pond-subtext text-sm mt-1">
                      {isLoading2FA
                        ? 'Checking status...'
                        : has2FA
                          ? 'Enabled'
                          : 'Add an extra layer of security to your account'}
                    </Text>
                  </View>
                  <Switch
                    value={has2FA}
                    onValueChange={() => {
                      if (has2FA) {
                        handleDisable2FA();
                      } else {
                        handleStart2FAEnrollment();
                      }
                    }}
                    disabled={isEnrolling2FA || isDisabling2FA || isLoading2FA}
                    trackColor={{ false: '#E1E5E2', true: '#3A6B58' }}
                    thumbColor={'#fff'}
                  />
                </View>
              </TouchableOpacity>

              {/* 2FA Setup Modal/View */}
              {show2FASetup && (
                <View className="py-4">
                  <View className="bg-pond-sand/10 p-4 rounded-xl mb-4 border border-pond-sand/30">
                    <Text className="text-pond-text font-semibold mb-2">Setup Authenticator App</Text>

                    <View className="items-center mb-6 bg-white p-4 rounded-xl self-center">
                      {totpUri && <QRCode value={totpUri} size={200} />}
                    </View>

                    <Text className="text-pond-text text-center mb-2">
                      Scan this QR code with your authenticator app (like Google Authenticator or Authy).
                    </Text>
                    <Text className="text-pond-subtext text-center text-xs mb-4 select-all">
                      Secret: {totpSecret}
                    </Text>

                    <FormControl className="mb-6">
                      <FormControlLabel>
                        <FormControlLabelText className="text-pond-text font-medium">Verification Code</FormControlLabelText>
                      </FormControlLabel>
                      <Input className="border-pond-sand bg-pond-page">
                        <InputField
                          placeholder="000000"
                          value={verificationCode}
                          onChangeText={setVerificationCode}
                          keyboardType="number-pad"
                          maxLength={6}
                          className="text-pond-text text-center tracking-widest font-mono"
                        />
                      </Input>
                    </FormControl>

                    <View className="flex-row gap-2">
                      <Button
                        onPress={handleVerify2FA}
                        isDisabled={isVerifying2FA}
                        className="flex-1 bg-primary-500 rounded-full"
                      >
                        {isVerifying2FA ? (
                          <View className="flex-row items-center justify-center">
                            <LoadingFrog size={20} showQuote={false} message="" />
                            <ButtonText className="text-white font-medium text-sm ml-2">Verifying...</ButtonText>
                          </View>
                        ) : (
                          <ButtonText className="text-white font-medium text-sm">Verify & Enable</ButtonText>
                        )}
                      </Button>

                      <Button
                        onPress={handleCancel2FASetup}
                        isDisabled={isVerifying2FA}
                        variant="outline"
                        className="flex-1 border-outline-200 rounded-full"
                      >
                        <ButtonText className="text-pond-text font-medium text-sm">Cancel</ButtonText>
                      </Button>
                    </View>
                  </View>
                </View>
              )}

              <TouchableOpacity
                onPress={signOut}
                className="py-3"
              >
                <Text className="text-pond-text text-base">Sign Out</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Community */}
          <View className="mb-8">
            <Text className="text-2xl font-heading font-semibold text-pond-text mb-4">Community</Text>

            <View className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-6 shadow-soft-xs">
              <TouchableOpacity
                onPress={() => Linking.openURL('https://discord.gg/f5D5hhB7tq')}
                className="py-3"
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-1">
                    <Text className="text-pond-text text-base font-medium">Join us on Discord</Text>
                    <Text className="text-pond-subtext text-sm mt-1">Connect with other Pond users, share feedback, and get support.</Text>
                  </View>
                  <Text className="text-2xl">💬</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>

          {/* Data & Storage */}
          <View className="mb-8">
            <Text className="text-xl font-heading font-semibold text-pond-text mb-4">Data & Storage</Text>

            <View className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-6 shadow-soft-xs">
              <TouchableOpacity
                onPress={handleDownloadData}
                disabled={isExportingData}
                className="py-3 border-b border-pond-sand/30"
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-1">
                    <Text className="text-pond-text text-base font-medium">Download My Data</Text>
                    <Text className="text-pond-subtext text-sm mt-1">
                      {isExportingData ? 'Preparing download...' : 'Get a copy of your posts and profile data'}
                    </Text>
                  </View>
                  {isExportingData && <LoadingFrog size={20} showQuote={false} message="" />}
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleClearCache}
                className="py-3"
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-1">
                    <Text className="text-pond-text text-base font-medium">Clear Cache</Text>
                    <Text className="text-pond-subtext text-sm mt-1">Free up space and fix loading issues</Text>
                  </View>
                </View>
              </TouchableOpacity>
            </View>
          </View>



          {/* Danger Zone */}
          <View className="mb-12">
            <Text className="text-2xl font-heading font-semibold text-red-400 mb-4">Danger Zone</Text>

            <View className="bg-pond-surface border border-red-100 rounded-3xl p-6 shadow-soft-xs">
              <TouchableOpacity
                onPress={handleDeleteAccount}
                className="py-2"
              >
                <Text className="text-red-500 text-base font-medium mb-1">Delete Account</Text>
                <Text className="text-pond-subtext text-sm">
                  Permanently delete your account and all your data. This action cannot be undone.
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Admin Dashboard Link (if admin) */}
          {isAdminUser && (
            <View className="mb-8">
              <TouchableOpacity
                onPress={() => navigation.navigate('AdminDashboard')}
                className="bg-pond-text py-3 rounded-full"
              >
                <Text className="text-pond-page text-center font-bold">Admin Dashboard</Text>
              </TouchableOpacity>
            </View>
          )}

          <View className="items-center mb-8">
            <Text className="text-pond-subtext text-xs">
              Pond v1.0.0 • Built with Expo & Supabase
            </Text>
          </View>
        </View>
      </ScrollView>
    </Container>
  );
}
