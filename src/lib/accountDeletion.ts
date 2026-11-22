import AsyncStorage from '@react-native-async-storage/async-storage';
import { removeDraftStorage } from './draftStorage';
import { supabase } from './supabase';

export async function deleteMyAccount(userId: string): Promise<'deleted' | 'needs-code'> {
  let previousFile: string | undefined;
  while (true) {
    const { data, error } = await supabase.rpc('delete_my_account', { expected_user_id: userId });
    if (error?.code === 'P0MFA') return 'needs-code';
    if (error) throw new Error(error.code === '42501' ? error.message : 'Account deletion could not finish. Please try again.');
    if (data?.deleted === true) return 'deleted';

    const { bucket, paths } = data ?? {};
    if (!['post-images', 'profile-pictures'].includes(bucket) || !Array.isArray(paths) || !paths.length ||
      !paths.every(path => typeof path === 'string' && path.startsWith(userId + '/'))) {
      throw new Error('Pond could not verify which photos to remove. Please try again.');
    }
    const firstFile = bucket + '/' + paths[0];
    if (firstFile === previousFile) throw new Error('Some photos could not be removed. Please retry deletion.');
    previousFile = firstFile;
    const { error: storageError } = await supabase.storage.from(bucket).remove(paths);
    if (storageError) throw new Error('Photo removal was interrupted. Please retry deletion.');
  }
}

export async function clearDeletedAccountData(userId: string) {
  await Promise.all([
    removeDraftStorage(`pond.drafts.v1:${userId}`),
    AsyncStorage.multiRemove([`pond.catchup.v1:${userId}`, `pond.welcome.v1:${userId}`]),
  ]);
}
