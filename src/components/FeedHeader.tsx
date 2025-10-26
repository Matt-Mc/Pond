import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, Platform, Alert, Image } from 'react-native';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';

interface FeedHeaderProps {
  onNavigateToProfile: () => void;
  onNavigateToSettings: () => void;
  onNavigateToUserProfile: (userId: string) => void;
}

export default function FeedHeader({ onNavigateToProfile, onNavigateToSettings, onNavigateToUserProfile }: FeedHeaderProps) {
  const { user, signOut } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [hasPendingRequests, setHasPendingRequests] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    checkPendingRequests();
    loadProfileData();
  }, [user]);

  const loadProfileData = async () => {
    if (!user?.id) return;

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('avatar_url')
        .eq('id', user.id)
        .single();

      if (error) throw error;
      if (data?.avatar_url) {
        setAvatarUrl(data.avatar_url);
      }
    } catch (error) {
      console.error('Error loading profile data:', error);
    }
  };

  const checkPendingRequests = async () => {
    if (!user) return;

    try {
      const { count, error } = await supabase
        .from('friendships')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending')
        .or(`user_id_1.eq.${user.id},user_id_2.eq.${user.id}`)
        .neq('requester_id', user.id);

      if (error) throw error;

      setHasPendingRequests((count || 0) > 0);
    } catch (error: any) {
      console.error('Error checking pending requests:', error);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error: any) {
      console.error('Sign out error:', error.message);
    }
  };

  const handleSearch = async () => {
    if (searchQuery.trim().length === 0) {
      return;
    }

    try {
      // Exact match search for display_name
      const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name')
        .eq('display_name', searchQuery.trim())
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          // No rows found
          if (Platform.OS === 'web') {
            alert(`User "${searchQuery}" not found`);
          } else {
            Alert.alert('Not Found', `User "${searchQuery}" not found`);
          }
        } else {
          throw error;
        }
        return;
      }

      if (data) {
        // Navigate to user profile
        setSearchQuery('');
        onNavigateToUserProfile(data.id);
      }
    } catch (error: any) {
      console.error('Error searching for user:', error);
      if (Platform.OS === 'web') {
        alert('Failed to search for user: ' + error.message);
      } else {
        Alert.alert('Error', 'Failed to search for user: ' + error.message);
      }
    }
  };

  // Get user's display name or email
  const displayName = user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'User';

  // Generate initials for profile picture placeholder
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <View className="bg-slate-800 border-b border-slate-700 py-3">
      <View className="flex-row items-center justify-between px-4">
        {/* Profile picture - click to go to profile */}
        <TouchableOpacity
          onPress={onNavigateToProfile}
          className="flex-row items-center relative"
        >
          <View className="w-10 h-10 rounded-full bg-teal-600 items-center justify-center overflow-hidden">
            {avatarUrl ? (
              <Image
                source={{ uri: avatarUrl }}
                className="w-full h-full"
                style={{ resizeMode: 'cover' }}
              />
            ) : (
              <Text className="text-white font-bold text-sm">{initials}</Text>
            )}
          </View>
          {/* Red dot indicator for pending friend requests */}
          {hasPendingRequests && (
            <View className="absolute top-0 right-0 w-3 h-3 rounded-full bg-red-500 border-2 border-slate-800" />
          )}
        </TouchableOpacity>

        {/* Search bar */}
        <View className="flex-1 mx-4">
          <View className="flex-row items-center border border-slate-600 bg-slate-900 rounded px-3 py-1">
            <TextInput
              className="flex-1 text-base py-1 text-slate-200"
              placeholder="Search users..."
              placeholderTextColor="#94a3b8"
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleSearch}
              returnKeyType="search"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                className="ml-2"
              >
                <Text className="text-slate-400 text-sm">✕</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Logout button */}
        <TouchableOpacity
          onPress={handleSignOut}
          className="border border-teal-600 px-3 py-1"
        >
          <Text className="text-teal-400 text-sm">Logout</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
