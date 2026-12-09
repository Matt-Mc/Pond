import { Platform } from 'react-native';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { supabase } from './supabase';

async function compressImage(uri: string): Promise<string> {
  try {
    const res = await manipulateAsync(uri, [{ resize: { width: 1080 } }], { compress: 0.85, format: SaveFormat.JPEG });
    return res.uri;
  } catch (e) {
    console.error('Error compressing image:', e);
    return uri;
  }
}

export async function uploadPostImage(uri: string, userId: string): Promise<string> {
  const compressed = await compressImage(uri);
  const fileName = `${userId}/${Date.now()}_${Math.random().toString(36).substring(7)}.jpg`;
  const res = await fetch(compressed);
  const file = Platform.OS === 'web' ? await res.blob() : await res.arrayBuffer();
  const { error } = await supabase.storage.from('post-images').upload(fileName, file, {
    contentType: 'image/jpeg', cacheControl: '0', upsert: false,
  });
  if (error) throw error;
  return fileName;
}

export function postPhotoPath(reference: string): string {
  const prefix = process.env.EXPO_PUBLIC_SUPABASE_URL + '/storage/v1/object/public/post-images/';
  const path = reference.startsWith(prefix) ? decodeURIComponent(reference.slice(prefix.length)) : reference;
  if (!/^[a-f0-9-]{36}\/[^?#:%\\]+$/i.test(path) || path.split('/').some(p => !p || p === '.' || p === '..')) {
    throw new Error('Invalid post photo reference');
  }
  return path;
}

export async function downloadPostPhoto(reference: string, signal: AbortSignal): Promise<Blob> {
  const path = postPhotoPath(reference).split('/').map(encodeURIComponent).join('/');
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error('Sign in to view this photo');
  const url = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/storage/v1/object/authenticated/post-images/${path}`;
  const res = await fetch(url, {
    headers: { Authorization: 'Bearer ' + session.access_token, apikey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY! },
    cache: 'no-store',
    signal,
  });
  if (!res.ok) throw new Error('Photo unavailable');
  return res.blob();
}

export async function deletePostImage(reference: string, userId: string): Promise<void> {
  const path = postPhotoPath(reference);
  if (path.split('/')[0] !== userId) throw new Error('Unauthorized to delete this image');
  const { error } = await supabase.storage.from('post-images').remove([path]);
  if (error) throw error;
}

export async function uploadProfileImage(uri: string, userId: string): Promise<string> {
  const compressed = await compressImage(uri);
  const fileName = `${userId}/avatar_${Date.now()}.jpg`;
  const file = await (await fetch(compressed)).blob();
  const { error } = await supabase.storage.from('profile-pictures').upload(fileName, file, {
    contentType: 'image/jpeg', cacheControl: '3600', upsert: true,
  });
  if (error) throw error;
  return supabase.storage.from('profile-pictures').getPublicUrl(fileName).data.publicUrl;
}

export async function deleteProfileImage(imageUrl: string, userId: string): Promise<void> {
  const fileName = new URL(imageUrl).pathname.split('/').slice(-2).join('/');
  if (!fileName.startsWith(userId)) throw new Error('Unauthorized to delete this profile picture');
  const { error } = await supabase.storage.from('profile-pictures').remove([fileName]);
  if (error) throw error;
}
