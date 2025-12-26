import { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { networkManager } from './networkManager';
import { withTimeout, isSessionTimeoutError } from './sessionTimeout';

export type SessionExpiryWarning = {
  showWarning: boolean;
  minutesRemaining: number;
};

export type TokenRefreshCallback = (success: boolean, error?: Error) => void;

class TokenRefreshManager {
  private sessionExpiryCheckInterval: NodeJS.Timeout | null = null;
  private refreshCallbacks: TokenRefreshCallback[] = [];
  private isRefreshing: boolean = false;
  private refreshPromise: Promise<boolean> | null = null;
  private pendingRefresh: boolean = false;
  private readonly EXPIRY_WARNING_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes

  /**
   * Start monitoring session expiry
   */
  startMonitoring(session: Session | null) {
    // Clear existing interval
    this.stopMonitoring();

    if (!session) {
      return;
    }

    console.log('Starting session expiry monitoring');

    // Check every 60 seconds
    this.sessionExpiryCheckInterval = setInterval(() => {
      this.checkSessionExpiry(session);
    }, 60 * 1000);

    // Also check immediately
    this.checkSessionExpiry(session);
  }

  /**
   * Stop monitoring session expiry
   */
  stopMonitoring() {
    if (this.sessionExpiryCheckInterval) {
      clearInterval(this.sessionExpiryCheckInterval);
      this.sessionExpiryCheckInterval = null;
    }
  }

  /**
   * Check if session is expiring soon
   */
  private checkSessionExpiry(session: Session) {
    const expiryInfo = this.getSessionExpiryInfo(session);

    if (!expiryInfo) {
      return;
    }

    const { expiresAt, timeUntilExpiry } = expiryInfo;

    // Log session status
    const minutesRemaining = Math.floor(timeUntilExpiry / 1000 / 60);
    console.log(`Session expires in ${minutesRemaining} minutes (at ${expiresAt.toLocaleString()})`);

    // If session has expired, stop monitoring
    if (timeUntilExpiry <= 0) {
      console.log('Session has expired');
      this.stopMonitoring();
    }
  }

  /**
   * Get session expiry information
   */
  getSessionExpiryInfo(session: Session | null): {
    expiresAt: Date;
    timeUntilExpiry: number;
    isExpiringSoon: boolean;
  } | null {
    if (!session || !session.expires_at) {
      return null;
    }

    const expiresAt = new Date(session.expires_at * 1000);
    const timeUntilExpiry = expiresAt.getTime() - Date.now();
    const isExpiringSoon = timeUntilExpiry <= this.EXPIRY_WARNING_THRESHOLD_MS && timeUntilExpiry > 0;

    return {
      expiresAt,
      timeUntilExpiry,
      isExpiringSoon,
    };
  }

  /**
   * Handle token refresh failure with retry logic
   */
  async handleTokenRefreshFailure(): Promise<boolean> {
    if (this.isRefreshing) {
      console.log('Token refresh already in progress');
      return false;
    }

    console.log('Handling token refresh failure');
    this.isRefreshing = true;

    try {
      // Use network manager for retry logic
      await networkManager.executeWithRetry(
        async () => {
          console.log('Attempting to refresh session...');

          // Wrap refresh session call with 2-second timeout
          const { data, error } = await withTimeout(
            supabase.auth.refreshSession(),
            2000,
            'Session refresh timed out after 2 seconds'
          );

          if (error) {
            console.error('Session refresh failed:', error.message);
            throw error;
          }

          if (!data.session) {
            console.error('Session refresh returned no session');
            throw new Error('No session returned from refresh');
          }

          console.log('Session refreshed successfully');
          return data.session;
        },
        2 // Conservative: 2 retries (1s, 3s backoff)
      );

      // Success
      this.isRefreshing = false;
      this.notifyRefreshCallbacks(true);
      return true;
    } catch (error: any) {
      // Check if this is a timeout error
      if (isSessionTimeoutError(error)) {
        console.error('Token refresh timed out after 2 seconds - session will be invalidated');
        this.stopMonitoring(); // Stop monitoring since session is now invalid
      } else {
        console.error('Token refresh failed after all retries:', error.message);
      }

      this.isRefreshing = false;
      this.notifyRefreshCallbacks(false, error);
      return false;
    }
  }

  /**
   * Subscribe to token refresh results
   */
  onRefreshResult(callback: TokenRefreshCallback): () => void {
    this.refreshCallbacks.push(callback);
    // Return unsubscribe function
    return () => {
      this.refreshCallbacks = this.refreshCallbacks.filter((cb) => cb !== callback);
    };
  }

  /**
   * Notify callbacks about refresh result
   */
  private notifyRefreshCallbacks(success: boolean, error?: Error) {
    this.refreshCallbacks.forEach((callback) => callback(success, error));
  }

  /**
   * Mark that a refresh is needed (lazy refresh)
   * This will be triggered on the next action via ensureFreshSession()
   */
  markPendingRefresh() {
    console.log('Marking pending refresh - will refresh on next user action');
    this.pendingRefresh = true;
    this.refreshPromise = null; // Reset promise so we'll create a new one
  }

  /**
   * Check if a refresh is pending
   */
  isRefreshPending(): boolean {
    return this.pendingRefresh;
  }

  /**
   * Clear the pending refresh flag (called after successful refresh or if refresh is not needed)
   */
  private clearPendingRefresh() {
    this.pendingRefresh = false;
  }

  /**
   * Ensure fresh session before a user action
   * If a refresh is pending, perform it now and wait for completion
   * Returns true if session is fresh (or refresh succeeded), false if refresh failed
   */
  async ensureFreshSession(): Promise<{ success: boolean; error?: Error }> {
    // If no pending refresh, session is considered fresh
    if (!this.pendingRefresh) {
      return { success: true };
    }

    console.log('Pending refresh detected - refreshing before user action');

    // If refresh is already in progress, wait for it
    if (this.refreshPromise) {
      console.log('Refresh already in progress - waiting for completion');
      try {
        const success = await this.refreshPromise;
        return { success };
      } catch (error) {
        return { success: false, error: error as Error };
      }
    }

    // Start a new refresh
    this.refreshPromise = this.performLazyRefresh();

    try {
      const success = await this.refreshPromise;
      this.refreshPromise = null;
      return { success };
    } catch (error) {
      this.refreshPromise = null;
      return { success: false, error: error as Error };
    }
  }

  /**
   * Perform the lazy refresh
   * This is called by ensureFreshSession() when a pending refresh is detected
   */
  private async performLazyRefresh(): Promise<boolean> {
    if (this.isRefreshing) {
      console.log('Refresh already in progress');
      return false;
    }

    console.log('Performing lazy refresh');
    this.isRefreshing = true;

    try {
      // Check current session first
      const { data: { session }, error: sessionError } = await withTimeout(
        supabase.auth.getSession(),
        2000,
        'Session check timed out during lazy refresh'
      );

      if (sessionError) {
        console.error('Session check failed during lazy refresh:', sessionError.message);
        this.clearPendingRefresh();
        return false;
      }

      if (!session) {
        console.log('No session found - clearing pending refresh');
        this.clearPendingRefresh();
        return false;
      }

      // Check if session is still valid
      const expiryInfo = this.getSessionExpiryInfo(session);
      if (!expiryInfo) {
        console.log('No expiry info - clearing pending refresh');
        this.clearPendingRefresh();
        return true; // No expiry info means session doesn't expire, consider it valid
      }

      const { timeUntilExpiry } = expiryInfo;
      const minutesRemaining = Math.floor(timeUntilExpiry / 1000 / 60);

      // If session is still valid for more than 5 minutes, no need to refresh
      if (timeUntilExpiry > this.EXPIRY_WARNING_THRESHOLD_MS) {
        console.log(`Session is still valid (${minutesRemaining}m remaining) - no refresh needed`);
        this.clearPendingRefresh();
        return true;
      }

      // Session is expiring soon or expired, refresh it
      console.log(`Session expiring soon (${minutesRemaining}m remaining) - refreshing now`);

      // Use network manager for retry logic
      await networkManager.executeWithRetry(
        async () => {
          console.log('Attempting to refresh session...');

          const { data, error } = await withTimeout(
            supabase.auth.refreshSession(),
            2000,
            'Session refresh timed out during lazy refresh'
          );

          if (error) {
            console.error('Session refresh failed:', error.message);
            throw error;
          }

          if (!data.session) {
            console.error('Session refresh returned no session');
            throw new Error('No session returned from refresh');
          }

          console.log('Session refreshed successfully');
          return data.session;
        },
        2 // 2 retries with exponential backoff
      );

      this.clearPendingRefresh();
      this.notifyRefreshCallbacks(true);
      return true;
    } catch (error: any) {
      console.error('Lazy refresh failed:', error.message);

      // Check if this is a timeout error
      if (isSessionTimeoutError(error)) {
        console.error('Lazy refresh timed out - session may be invalid');
      }

      this.clearPendingRefresh();
      this.notifyRefreshCallbacks(false, error);
      return false;
    } finally {
      this.isRefreshing = false;
    }
  }

  /**
   * Cleanup resources
   */
  destroy() {
    this.stopMonitoring();
    this.refreshCallbacks = [];
  }
}

// Singleton instance
export const tokenRefreshManager = new TokenRefreshManager();
