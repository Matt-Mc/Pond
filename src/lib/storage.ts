import { supabase } from './supabase';
import { Platform } from 'react-native';

/**
 * Upload an image to Supabase Storage
 * @param uri - The local URI of the image
 * @param userId - The ID of the user uploading the image
 * @returns The public URL of the uploaded image
 */
export async function uploadPostImage(uri: string, userId: string): Promise<string> {
  try {
    // Generate a unique filename
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(7);
    const fileExt = uri.split('.').pop() || 'jpg';
    const fileName = `${userId}/${timestamp}_${random}.${fileExt}`;

    let file: Blob | File;

    if (Platform.OS === 'web') {
      // For web, fetch the blob from the URI
      const response = await fetch(uri);
      file = await response.blob();
    } else {
      // For mobile, we need to convert the URI to a blob
      const response = await fetch(uri);
      const blob = await response.blob();
      file = blob;
    }

    // Upload to Supabase Storage
    const { data, error } = await supabase.storage
      .from('post-images')
      .upload(fileName, file, {
        contentType: `image/${fileExt}`,
        cacheControl: '3600',
        upsert: false,
      });

    if (error) {
      throw error;
    }

    // Get the public URL
    const { data: { publicUrl } } = supabase.storage
      .from('post-images')
      .getPublicUrl(fileName);

    return publicUrl;
  } catch (error) {
    console.error('Error uploading image:', error);
    throw error;
  }
}

/**
 * Delete an image from Supabase Storage
 * @param imageUrl - The public URL of the image to delete
 * @param userId - The ID of the user who owns the image
 */
export async function deletePostImage(imageUrl: string, userId: string): Promise<void> {
  try {
    // Extract the file path from the URL
    const url = new URL(imageUrl);
    const pathParts = url.pathname.split('/');
    const fileName = pathParts.slice(-2).join('/'); // Gets "userId/filename.jpg"

    // Only delete if the file belongs to this user
    if (!fileName.startsWith(userId)) {
      throw new Error('Unauthorized to delete this image');
    }

    const { error } = await supabase.storage
      .from('post-images')
      .remove([fileName]);

    if (error) {
      throw error;
    }
  } catch (error) {
    console.error('Error deleting image:', error);
    throw error;
  }
}
