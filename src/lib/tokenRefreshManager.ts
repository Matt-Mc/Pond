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
   * Cleanup resources
   */
  destroy() {
    this.stopMonitoring();
    this.refreshCallbacks = [];
  }
}

// Singleton instance
export const tokenRefreshManager = new TokenRefreshManager();
