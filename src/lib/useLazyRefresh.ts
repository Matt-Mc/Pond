import { useCallback } from 'react';
import { tokenRefreshManager } from './tokenRefreshManager';

/**
 * Custom hook for lazy token refresh
 * Provides a function to ensure session is fresh before user actions
 *
 * Usage:
 * ```tsx
 * const { ensureFresh } = useLazyRefresh();
 *
 * const handleAction = async () => {
 *   // Check and refresh session if needed before action
 *   const { success, error } = await ensureFresh();
 *
 *   if (!success) {
 *     // Handle refresh failure (e.g., show error, redirect to login)
 *     return;
 *   }
 *
 *   // Proceed with user action
 *   await someSupabaseOperation();
 * };
 * ```
 */
export function useLazyRefresh() {
  const ensureFresh = useCallback(async () => {
    return await tokenRefreshManager.ensureFreshSession();
  }, []);

  const isRefreshPending = useCallback(() => {
    return tokenRefreshManager.isRefreshPending();
  }, []);

  return {
    ensureFresh,
    isRefreshPending,
  };
}
