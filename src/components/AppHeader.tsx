import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, Platform } from 'react-native';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import Avatar from './Avatar';
import { useToast } from '../lib/ToastContext';
import { Button, ButtonText } from '../../components/ui/button';
import { Input, InputField } from '../../components/ui/input';
import { Pressable } from '../../components/ui/pressable';
import { 
  Modal, 
  ModalBackdrop, 
  ModalContent, 
  ModalHeader, 
  ModalBody, 
  ModalFooter 
} from '../../components/ui/modal';

interface AppHeaderProps {
  onNavigateToProfile: () => void;
  onNavigateToSettings: () => void;
  onNavigateToFriends: () => void;
  onNavigateToUserProfile: (userId: string) => void;
  onNavigateToSearch: (query: string) => void;
  currentScreen?: string; // Optional prop to highlight current section
  showSearch?: boolean; // Whether to show search bar (default true)
}

interface SearchResult {
  id: string;
  display_name: string;
  avatar_url?: string;
}

export default function AppHeader({
  onNavigateToProfile,
  onNavigateToSettings,
  onNavigateToFriends,
  onNavigateToUserProfile,
  onNavigateToSearch,
  currentScreen,
  showSearch = true
}: AppHeaderProps) {
  const { user, profile, signOut } = useAuth();
  const toast = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error: any) {
      console.error('Sign out error:', error.message);
    }
  };

  const handleSearch = useCallback(async (query: string) => {
    const trimmedQuery = query.trim();

    if (trimmedQuery.length === 0) {
      setSearchResults([]);
      setShowResults(false);
      return;
    }

    setIsSearching(true);

    try {
      // Case-insensitive partial match search for display_name
      const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, avatar_url')
        .ilike('display_name', `%${trimmedQuery}%`)
        .limit(10);

      if (error) {
        throw error;
      }

      setSearchResults(data || []);
      setShowResults(true);
    } catch (error: any) {
      console.error('Error searching for user:', error);
      toast.showError('Failed to search for user: ' + error.message);
    } finally {
      setIsSearching(false);
    }
  }, [toast]);

  const handleSelectUser = (userId: string) => {
    setSearchQuery('');
    setSearchResults([]);
    setShowResults(false);
    onNavigateToUserProfile(userId);
  };

  const handleSearchSubmit = () => {
    if (searchQuery.trim().length > 0) {
      setShowResults(false);
      onNavigateToSearch(searchQuery.trim());
    }
  };

  // Debounce search
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      handleSearch(searchQuery);
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [searchQuery, handleSearch]);

  // Get user's display name or email
  const displayName = profile?.display_name || user?.user_metadata?.display_name || user?.email?.split('@')[0] || 'User';

  return (
    <View className="pond-header bg-pond-header border-b border-pond-border py-3" style={{ zIndex: 100 }}>
      <View className="flex-row items-center justify-between px-4" style={{ zIndex: 100 }}>
        {/* Profile picture - click to show menu */}
        <View>
          <Pressable
            accessibilityRole="button" accessibilityLabel="Profile menu" accessibilityState={{ expanded: showProfileMenu }}
            onPress={() => setShowProfileMenu(!showProfileMenu)}
            className="flex-row items-center relative"
          >
            <Avatar avatarUrl={profile?.avatar_url} displayName={displayName} size="sm" />
          </Pressable>
        </View>

        {/* Search bar */}
        {showSearch && (
          <View className="flex-1 mx-4" style={{ zIndex: 100 }}>
            <Input
              variant="outline"
              size="md"
              className="border-pond-border bg-pond-surface-muted data-[focus=true]:bg-pond-surface"
            >
              <InputField
                className="text-pond-text placeholder:text-pond-subtext"
                aria-label="Search users"
                placeholder="Search users..."
                value={searchQuery}
                onChangeText={setSearchQuery}
                onSubmitEditing={handleSearchSubmit}
                returnKeyType="search"
              />
            </Input>
            {isSearching && (
              <Text className="text-pond-on-header text-sm px-3 mt-1">...</Text>
            )}
            {searchQuery.length > 0 && !isSearching && (
              <Pressable
                onPress={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                  setShowResults(false);
                }}
                accessibilityRole="button" accessibilityLabel="Clear search"
                className="pond-header-control-on-surface absolute right-3 top-3"
              >
                <Text className="text-pond-text text-sm">✕</Text>
              </Pressable>
            )}

            {/* Search results dropdown */}
            {showResults && searchQuery.length > 0 && (
              <View
                className="pond-header-control-on-surface absolute top-full left-0 right-0 mt-1 bg-pond-surface border border-pond-border rounded"
                style={{
                  zIndex: 1000,
                  maxHeight: 320,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 4 },
                  shadowOpacity: 0.3,
                  shadowRadius: 8,
                  elevation: 8,
                }}
              >
                {searchResults.length > 0 ? (
                  <ScrollView
                    style={{ maxHeight: 320 }}
                    nestedScrollEnabled={true}
                    keyboardShouldPersistTaps="handled"
                  >
                    {searchResults.map((result) => {
                      return (
                        <Pressable
                          key={result.id}
                          onPress={() => handleSelectUser(result.id)}
                          className="flex-row items-center px-3 py-3 border-b border-pond-border"
                        >
                          <Avatar avatarUrl={result.avatar_url} displayName={result.display_name || 'U'} size="xs" className="mr-3" />
                          <Text className="text-pond-text text-base">{result.display_name}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                ) : (
                  <View className="px-3 py-4">
                    <Text className="text-pond-subtext text-center text-sm">
                      No users found
                    </Text>
                  </View>
                )}
              </View>
            )}
          </View>
        )}

        {/* If search is hidden, add a spacer */}
        {!showSearch && <View className="flex-1" />}

        {/* Logout button */}
        <Button
          onPress={handleSignOut}
          size="sm"
          action="default"
          className="rounded-full border border-pond-on-header bg-pond-header data-[hover=true]:bg-pond-header data-[active=true]:bg-pond-header"
        >
          <ButtonText className="text-sm text-pond-on-header data-[hover=true]:underline data-[active=true]:underline">Logout</ButtonText>
        </Button>
      </View>

      {/* Profile Menu Modal */}
      <Modal
        isOpen={showProfileMenu}
        onClose={() => setShowProfileMenu(false)}
        size="xs"
      >
        <ModalBackdrop />
        <ModalContent className="bg-pond-surface border border-pond-border">
          <ModalHeader className="border-b border-pond-border">
            <Text className="text-pond-text text-base font-semibold">Menu</Text>
          </ModalHeader>
          <ModalBody className="p-0">
            <Pressable
              accessibilityRole="button" accessibilityState={{ selected: currentScreen === 'profile' }}
              onPress={() => {
                setShowProfileMenu(false);
                onNavigateToProfile();
              }}
              className={`px-4 py-3 border-b border-pond-border ${currentScreen === 'profile' ? 'bg-pond-accent-light' : ''}`}
            >
              <Text className={`text-base ${currentScreen === 'profile' ? 'text-pond-accent font-semibold underline' : 'text-pond-text'}`}>
                Profile
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button" accessibilityState={{ selected: currentScreen === 'friends' }}
              onPress={() => {
                setShowProfileMenu(false);
                onNavigateToFriends();
              }}
              className={`px-4 py-3 border-b border-pond-border flex-row items-center justify-between ${currentScreen === 'friends' ? 'bg-pond-accent-light' : ''}`}
            >
              <Text className={`text-base ${currentScreen === 'friends' ? 'text-pond-accent font-semibold underline' : 'text-pond-text'}`}>
                Friends
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button" accessibilityState={{ selected: currentScreen === 'settings' }}
              onPress={() => {
                setShowProfileMenu(false);
                onNavigateToSettings();
              }}
              className={`px-4 py-3 ${currentScreen === 'settings' ? 'bg-pond-accent-light' : ''}`}
            >
              <Text className={`text-base ${currentScreen === 'settings' ? 'text-pond-accent font-semibold underline' : 'text-pond-text'}`}>
                Settings
              </Text>
            </Pressable>
          </ModalBody>
        </ModalContent>
      </Modal>
    </View>
  );
}
