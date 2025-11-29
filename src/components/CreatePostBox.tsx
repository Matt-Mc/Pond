import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, Platform, ScrollView } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from '../lib/supabase';
import { uploadPostImage } from '../lib/storage';
import MarkdownToolbar from './MarkdownToolbar';
import LazyImage from './LazyImage';
import { useToast } from '../lib/ToastContext';
import ScalePressable from '../components/ScalePressable';

interface CreatePostBoxProps {
  onPostCreated: (postId?: string) => void;
}

export default function CreatePostBox({ onPostCreated }: CreatePostBoxProps) {
  const toast = useToast();
  const [content, setContent] = useState('');
  const [imageUris, setImageUris] = useState<string[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isPosting, setIsPosting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const [todayPostCount, setTodayPostCount] = useState<number | null>(null);
  const MAX_IMAGES = 5;
  const MAX_DAILY_POSTS = 5;

  const containerRef = useRef<any>(null);
  const textInputRef = useRef<any>(null);

  // Fetch today's post count
  const fetchTodayPostCount = async () => {
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) return;

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayStartISO = todayStart.toISOString();

      const { count, error: countError } = await supabase
        .from('posts')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .gte('created_at', todayStartISO);

      if (!countError && count !== null) {
        setTodayPostCount(count);
      }
    } catch (error) {
      console.error('Error fetching post count:', error);
    }
  };

  // Load post count on mount
  useEffect(() => {
    fetchTodayPostCount();
  }, []);

  const pickImage = async () => {
    if (imageUris.length >= MAX_IMAGES) {
      toast.showWarning(`You can only add up to ${MAX_IMAGES} images per post`);
      return;
    }

    // Request permission
    if (Platform.OS !== 'web') {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        toast.showWarning('Sorry, we need camera roll permissions to upload images!');
        return;
      }
    }

    // Launch image picker - allow multiple selection
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.8,
      selectionLimit: MAX_IMAGES - imageUris.length,
    });

    if (!result.canceled && result.assets) {
      const newUris = result.assets.map(asset => asset.uri);
      setImageUris(prev => [...prev, ...newUris].slice(0, MAX_IMAGES));
    }
  };

  const handlePost = async () => {
    if (content.trim().length === 0 && imageUris.length === 0) {
      return;
    }

    setIsPosting(true);

    try {
      // Get current user
      const { data: { user }, error: userError } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error('Not authenticated');
      }

      // Check daily post limit (5 posts per day)
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const todayStartISO = todayStart.toISOString();

      const { count, error: countError } = await supabase
        .from('posts')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .gte('created_at', todayStartISO);

      if (countError) {
        throw new Error('Failed to check post limit');
      }

      if (count !== null && count >= MAX_DAILY_POSTS) {
        toast.showWarning(`You've reached the daily limit of ${MAX_DAILY_POSTS} posts. Try again tomorrow!`);
        setIsPosting(false);
        return;
      }

      // Upload images to storage if any were selected
      let imageUrls: string[] | null = null;
      if (imageUris.length > 0) {
        console.log(`Uploading ${imageUris.length} images...`);
        setUploadProgress(0);

        let completed = 0;
        const total = imageUris.length;

        const uploadPromises = imageUris.map(async (uri) => {
          const url = await uploadPostImage(uri, user.id);
          completed++;
          setUploadProgress((completed / total) * 100);
          return url;
        });

        imageUrls = await Promise.all(uploadPromises);
        console.log('Images uploaded:', imageUrls);
      }

      // Insert post into database
      const { data, error } = await supabase
        .from('posts')
        .insert({
          user_id: user.id,
          content: content.trim(),
          image_url: imageUrls,
        })
        .select()
        .single();

      if (error) {
        throw error;
      }

      // Reset form
      setContent('');
      setImageUris([]);
      setUploadProgress(0);
      setIsExpanded(false);

      // Notify parent to refresh posts
      onPostCreated(data.id);

      // Refresh post count
      fetchTodayPostCount();

      // Show success message
      toast.showSuccess('Post created successfully!');

      console.log('Post created:', data);
    } catch (error: any) {
      console.error('Error creating post:', error);
      toast.showError('Failed to create post: ' + error.message);
    } finally {
      setIsPosting(false);
    }
  };

  const removeImage = (index: number) => {
    setImageUris(prev => prev.filter((_, i) => i !== index));
  };

  const handleInsertMarkdown = (before: string, after?: string) => {
    const start = selection.start;
    const end = selection.end;
    const selectedText = content.substring(start, end);

    let newText: string;
    let newCursorPos: number;

    if (after) {
      // Wrapping syntax (e.g., **bold**, *italic*)
      newText = content.substring(0, start) + before + selectedText + after + content.substring(end);
      newCursorPos = selectedText ? end + before.length + after.length : start + before.length;
    } else {
      // Prefix syntax (e.g., # heading, - list)
      newText = content.substring(0, start) + before + selectedText + content.substring(end);
      newCursorPos = start + before.length + selectedText.length;
    }

    setContent(newText);

    // Focus the text input and set cursor position
    if (textInputRef.current) {
      textInputRef.current.focus();
      // Set selection after a brief delay to ensure the text is updated
      setTimeout(() => {
        if (textInputRef.current?.setNativeProps) {
          textInputRef.current.setNativeProps({
            selection: { start: newCursorPos, end: newCursorPos }
          });
        }
      }, 10);
    }
  };

  // Drag and drop handlers (web only)
  const handleDragEnter = useCallback((e: any) => {
    e.preventDefault();
    e.stopPropagation();
    if (Platform.OS === 'web') {
      // Only set dragging if we're entering the container, not a child element
      if (e.currentTarget === e.target || e.currentTarget.contains(e.target)) {
        setIsDragging(true);
      }
    }
  }, []);

  const handleDragLeave = useCallback((e: any) => {
    e.preventDefault();
    e.stopPropagation();
    if (Platform.OS === 'web') {
      // Only unset dragging if we're leaving the container itself
      if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget)) {
        setIsDragging(false);
      }
    }
  }, []);

  const handleDragOver = useCallback((e: any) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback(async (e: any) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (Platform.OS !== 'web') return;

    const files = Array.from(e.dataTransfer.files) as File[];
    const imageFiles = files.filter(file => file.type.startsWith('image/'));

    if (imageFiles.length === 0) {
      toast.showWarning('Please drop image files only');
      return;
    }

    setImageUris(prev => {
      const remainingSlots = MAX_IMAGES - prev.length;
      if (remainingSlots === 0) {
        toast.showWarning(`You can only add up to ${MAX_IMAGES} images per post`);
        return prev;
      }

      const filesToAdd = imageFiles.slice(0, remainingSlots);

      // Convert files to blob URLs for preview
      const newUris = filesToAdd.map(file => URL.createObjectURL(file));

      if (imageFiles.length > remainingSlots) {
        toast.showInfo(`Only ${remainingSlots} image(s) added. Maximum ${MAX_IMAGES} images per post.`);
      }

      return [...prev, ...newUris];
    });
  }, [MAX_IMAGES, toast]);

  // Attach paste event listener on web
  useEffect(() => {
    if (Platform.OS !== 'web' || !textInputRef.current) return;

    const handlePaste = (e: ClipboardEvent) => {
      const clipboardData = e.clipboardData;
      if (!clipboardData) return;

      const items = clipboardData.items;
      if (!items) return;

      const imageFiles: File[] = [];

      // Extract image files from clipboard
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            imageFiles.push(file);
          }
        }
      }

      if (imageFiles.length === 0) return;

      // Prevent default paste behavior if we found images
      e.preventDefault();

      setImageUris(prev => {
        const remainingSlots = MAX_IMAGES - prev.length;
        if (remainingSlots === 0) {
          toast.showWarning(`You can only add up to ${MAX_IMAGES} images per post`);
          return prev;
        }

        const filesToAdd = imageFiles.slice(0, remainingSlots);

        // Convert files to blob URLs for preview
        const newUris = filesToAdd.map(file => URL.createObjectURL(file));

        if (imageFiles.length > remainingSlots) {
          toast.showInfo(`Only ${remainingSlots} image(s) added. Maximum ${MAX_IMAGES} images per post.`);
        }

        return [...prev, ...newUris];
      });
    };

    // Get the actual DOM element
    const inputElement = textInputRef.current;
    if (inputElement) {
      inputElement.addEventListener('paste', handlePaste);
      return () => {
        inputElement.removeEventListener('paste', handlePaste);
      };
    }
  }, [imageUris.length, toast]);

  // Attach drag and drop event listeners on web
  useEffect(() => {
    if (Platform.OS !== 'web' || !containerRef.current) return;

    const container = containerRef.current;

    container.addEventListener('dragenter', handleDragEnter);
    container.addEventListener('dragover', handleDragOver);
    container.addEventListener('dragleave', handleDragLeave);
    container.addEventListener('drop', handleDrop);

    return () => {
      container.removeEventListener('dragenter', handleDragEnter);
      container.removeEventListener('dragover', handleDragOver);
      container.removeEventListener('dragleave', handleDragLeave);
      container.removeEventListener('drop', handleDrop);
    };
  }, [handleDragEnter, handleDragOver, handleDragLeave, handleDrop]);

  return (
    <View
      ref={containerRef}
      className="bg-pond-surface p-4 mb-4 rounded-3xl shadow-md border border-pond-accent/10"
      style={{
        position: 'relative',
        borderWidth: isDragging ? 2 : 1,
        borderColor: isDragging ? '#3A6B58' : 'rgba(58, 107, 88, 0.1)',
      }}
    >
      <View className="flex-row justify-between items-center mb-3">
        <View className="flex-row items-center gap-2">
          <Text className="text-pond-text font-serif font-semibold text-base">
            What's on your mind?
          </Text>
          {todayPostCount !== null && todayPostCount > 0 && (
            <View
              className={`px-2 py-0.5 rounded-full ${todayPostCount >= MAX_DAILY_POSTS
                ? 'bg-red-100 border border-red-200'
                : todayPostCount >= 4
                  ? 'bg-amber-100 border border-amber-200'
                  : 'bg-pond-sand/50 border border-pond-sand'
                }`}
            >
              <Text
                className={`text-xs font-medium ${todayPostCount >= MAX_DAILY_POSTS
                  ? 'text-red-700'
                  : todayPostCount >= 4
                    ? 'text-amber-700'
                    : 'text-pond-subtext'
                  }`}
              >
                {todayPostCount >= MAX_DAILY_POSTS
                  ? 'Limit reached'
                  : `${todayPostCount}/${MAX_DAILY_POSTS} today`}
              </Text>
            </View>
          )}
        </View>
        <TouchableOpacity
          onPress={() => setShowAdvanced(!showAdvanced)}
          className={`px-3 py-1 border rounded-full ${showAdvanced ? 'bg-pond-accent border-pond-accent' : 'bg-pond-page border-pond-sand'}`}
        >
          <Text className={`text-xs font-semibold ${showAdvanced ? 'text-white' : 'text-pond-subtext'}`}>
            Advanced {showAdvanced ? '✓' : ''}
          </Text>
        </TouchableOpacity>
      </View>

      {isDragging && Platform.OS === 'web' && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(58, 107, 88, 0.1)',
            borderWidth: 2,
            borderColor: '#3A6B58',
            borderRadius: 24,
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            pointerEvents: 'none',
          }}
        >
          <View className="bg-pond-accent/90 px-6 py-4 rounded-full">
            <Text className="text-white text-xl font-bold">📷 Drop images here</Text>
          </View>
        </View>
      )}

      <TextInput
        ref={textInputRef}
        className="border border-pond-sand bg-pond-page/50 px-4 py-3 text-base min-h-[100px] mb-3 text-pond-text rounded-xl"
        placeholder="Share your thoughts... (Take your time, this is slow social)"
        placeholderTextColor="#94a3b8"
        value={content}
        onChangeText={setContent}
        onSelectionChange={(e) => setSelection(e.nativeEvent.selection)}
        multiline
        textAlignVertical="top"
        onFocus={() => setIsExpanded(true)}
      />

      {showAdvanced && (
        <MarkdownToolbar onInsertMarkdown={handleInsertMarkdown} />
      )}

      {imageUris.length > 0 && (
        <View className="mb-3">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={Platform.OS === 'web'}
            className="mb-2"
            contentContainerStyle={{ gap: 8 }}
            style={Platform.OS === 'web' ? { paddingBottom: 10 } : {}}
          >
            {imageUris.map((uri, index) => (
              <View
                key={index}
                className="relative bg-pond-sand/30 rounded-xl"
                style={{ width: 300 }}
              >
                <LazyImage
                  source={{ uri }}
                  style={{
                    width: 300,
                    height: 200,
                    borderRadius: 12,
                  }}
                  resizeMode="contain"
                />
                <TouchableOpacity
                  onPress={() => removeImage(index)}
                  className="absolute top-2 right-2 bg-white/90 w-7 h-7 items-center justify-center border border-pond-sand rounded-full shadow-sm"
                >
                  <Text className="text-pond-text text-xs font-bold">✕</Text>
                </TouchableOpacity>
                {/* Image indicator */}
                <View className="absolute bottom-2 right-2 bg-black/50 px-2 py-1 rounded-full">
                  <Text className="text-white text-xs">{index + 1}/{imageUris.length}</Text>
                </View>
              </View>
            ))}
          </ScrollView>
          <Text className="text-pond-subtext text-xs">
            {imageUris.length}/{MAX_IMAGES} images • Swipe to see all
          </Text>
        </View>
      )}

      {isExpanded && (
        <View className="flex-row justify-between items-center">
          <ScalePressable
            onPress={pickImage}
            className="flex-row items-center border border-pond-sand px-4 py-2 rounded-full bg-pond-page hover:bg-pond-sand/50"
            disabled={imageUris.length >= MAX_IMAGES}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 16,
              paddingVertical: 8,
              borderRadius: 9999,
              borderWidth: 1,
              borderColor: '#E8E6E1',
              backgroundColor: '#FDFCF8' // pond-page
            }}
          >
            <Text className={`text-sm font-medium ${imageUris.length >= MAX_IMAGES ? 'text-pond-subtext' : 'text-pond-text'}`}>
              📷 Add Image{imageUris.length > 0 ? 's' : ''} {imageUris.length >= MAX_IMAGES ? '(Max)' : ''}
            </Text>
          </ScalePressable>

          <View className="flex-row gap-2 items-center">
            {isPosting && imageUris.length > 0 && (
              <View className="mr-2 flex-row items-center gap-2">
                <View className="w-24 h-2 bg-pond-sand rounded-full overflow-hidden">
                  <View
                    className="h-full bg-pond-accent"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </View>
                <Text className="text-xs text-pond-subtext font-medium">
                  {Math.round(uploadProgress)}%
                </Text>
              </View>
            )}

            <ScalePressable
              onPress={() => {
                setContent('');
                setImageUris([]);
                setIsExpanded(false);
              }}
              className="border border-pond-sand px-4 py-2 rounded-full hover:bg-pond-sand/50"
              style={{
                paddingHorizontal: 16,
                paddingVertical: 8,
                borderRadius: 9999,
                borderWidth: 1,
                borderColor: '#E8E6E1'
              }}
            >
              <Text className="text-pond-subtext text-sm font-medium">Cancel</Text>
            </ScalePressable>

            <ScalePressable
              onPress={handlePost}
              disabled={content.trim().length === 0 && imageUris.length === 0 || isPosting}
              className={`px-6 py-2 rounded-full border ${content.trim().length === 0 && imageUris.length === 0 || isPosting
                ? 'border-pond-sand shadow-sm'
                : 'border-pond-accent shadow-md'
                }`}
              style={{
                paddingHorizontal: 24,
                paddingVertical: 8,
                borderRadius: 9999,
                borderWidth: 1,
                backgroundColor: content.trim().length === 0 && imageUris.length === 0 || isPosting
                  ? '#E8E6E1' // pond-sand
                  : '#3A6B58', // pond-accent
                borderColor: content.trim().length === 0 && imageUris.length === 0 || isPosting
                  ? '#E8E6E1'
                  : '#3A6B58'
              }}
            >
              <Text className={`text-sm font-bold ${content.trim().length === 0 && imageUris.length === 0 || isPosting
                ? 'text-pond-subtext'
                : 'text-white'
                }`}>{isPosting ? 'Posting...' : 'Post'}</Text>
            </ScalePressable>
          </View>
        </View>
      )}
    </View>
  );
}
