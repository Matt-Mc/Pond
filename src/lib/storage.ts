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

    // Debug logging
    console.log('Delete Image Debug:');
    console.log('- Full URL:', imageUrl);
    console.log('- Pathname:', url.pathname);
    console.log('- Path parts:', pathParts);
    console.log('- User ID:', userId);

    // Find the bucket name and get everything after it
    const bucketIndex = pathParts.indexOf('post-images');
    if (bucketIndex === -1) {
      throw new Error('Invalid image URL: bucket not found');
    }

    const fileName = pathParts.slice(bucketIndex + 1).join('/'); // Gets "userId/filename.jpg"
    console.log('- Extracted fileName:', fileName);

    // Only delete if the file belongs to this user
    if (!fileName.startsWith(userId)) {
      console.error('Authorization failed:', { fileName, userId, startsWith: fileName.startsWith(userId) });
      throw new Error('Unauthorized to delete this image');
    }

    const { error } = await supabase.storage
      .from('post-images')
      .remove([fileName]);

    if (error) {
      throw error;
    }

    console.log('Image deleted successfully:', fileName);
  } catch (error) {
    console.error('Error deleting image:', error);
    throw error;
  }
}

/**
 * Upload a profile picture to Supabase Storage
 * @param uri - The local URI of the image
 * @param userId - The ID of the user uploading the image
 * @returns The public URL of the uploaded profile picture
 */
export async function uploadProfileImage(uri: string, userId: string): Promise<string> {
  try {
    // Generate a unique filename
    const timestamp = Date.now();
    const fileExt = uri.split('.').pop() || 'jpg';
    const fileName = `${userId}/avatar_${timestamp}.${fileExt}`;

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
      .from('profile-pictures')
      .upload(fileName, file, {
        contentType: `image/${fileExt}`,
        cacheControl: '3600',
        upsert: true, // Allow overwriting old profile pictures
      });

    if (error) {
      throw error;
    }

    // Get the public URL
    const { data: { publicUrl } } = supabase.storage
      .from('profile-pictures')
      .getPublicUrl(fileName);

    return publicUrl;
  } catch (error) {
    console.error('Error uploading profile image:', error);
    throw error;
  }
}

/**
 * Delete a profile picture from Supabase Storage
 * @param imageUrl - The public URL of the profile picture to delete
 * @param userId - The ID of the user who owns the profile picture
 */
export async function deleteProfileImage(imageUrl: string, userId: string): Promise<void> {
  try {
    // Extract the file path from the URL
    const url = new URL(imageUrl);
    const pathParts = url.pathname.split('/');
    const fileName = pathParts.slice(-2).join('/'); // Gets "userId/avatar_timestamp.jpg"

    // Only delete if the file belongs to this user
    if (!fileName.startsWith(userId)) {
      throw new Error('Unauthorized to delete this profile picture');
    }

    const { error } = await supabase.storage
      .from('profile-pictures')
      .remove([fileName]);

    if (error) {
      throw error;
    }
  } catch (error) {
    console.error('Error deleting profile picture:', error);
    throw error;
  }
}
