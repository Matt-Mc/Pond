import AsyncStorage from '@react-native-async-storage/async-storage';

export type TourStep = 'welcome' | 'frog' | 'writing' | 'invite';

export type TourProgress =
  | { step: Exclude<TourStep, 'invite'> }
  | { step: 'invite'; postId?: string };

type SavedTourProgress = TourProgress | 'dismissed';

const storageKey = (userId: string) => `pond.welcome.v1:${userId}`;

export async function readTourProgress(userId: string): Promise<SavedTourProgress | null> {
  const saved = await AsyncStorage.getItem(storageKey(userId));
  switch (saved) {
    case null:
    case 'dismissed':
      return saved;
    case 'welcome':
    case 'frog':
    case 'writing':
    case 'invite':
      return { step: saved };
  }
  try {
    const progress: unknown = JSON.parse(saved);
    if (typeof progress === 'object' && progress !== null && 'step' in progress && progress.step === 'invite'
      && 'postId' in progress && typeof progress.postId === 'string' && progress.postId.trim()) {
      return { step: 'invite', postId: progress.postId };
    }
  } catch {
    return null;
  }
  return null;
}

export function saveTourProgress(userId: string, progress: SavedTourProgress): Promise<void> {
  const saved = progress === 'dismissed' ? progress
    : progress.step === 'invite' && progress.postId ? JSON.stringify(progress) : progress.step;
  return AsyncStorage.setItem(storageKey(userId), saved);
}
