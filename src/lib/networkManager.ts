import NetInfo, { NetInfoState } from '@react-native-community/netinfo';

export type QueuedOperation = {
  id: string;
  operation: () => Promise<any>;
  retries: number;
  maxRetries: number;
  createdAt: number;
};

export type NetworkStatus = {
  isConnected: boolean;
  isInternetReachable: boolean | null;
  type: string | null;
};

class NetworkManager {
  private isConnected: boolean = true;
  private isInternetReachable: boolean | null = null;
  private networkType: string | null = null;
  private operationQueue: QueuedOperation[] = [];
  private listeners: Array<(status: NetworkStatus) => void> = [];
  private unsubscribe: (() => void) | null = null;

  constructor() {
    this.initialize();
  }

  private initialize() {
    // Subscribe to network state changes
    this.unsubscribe = NetInfo.addEventListener((state: NetInfoState) => {
      const wasConnected = this.isConnected;
      this.isConnected = state.isConnected ?? false;
      this.isInternetReachable = state.isInternetReachable;
      this.networkType = state.type;

      console.log('Network state changed:', {
        isConnected: this.isConnected,
        isInternetReachable: this.isInternetReachable,
        type: this.networkType,
      });

      // Notify listeners
      this.notifyListeners();

      // If we just came back online, process queued operations
      if (!wasConnected && this.isConnected && this.isInternetReachable) {
        console.log('Network reconnected - processing queued operations');
        this.processQueue();
      }
    });

    // Get initial network state
    NetInfo.fetch().then((state: NetInfoState) => {
      this.isConnected = state.isConnected ?? false;
      this.isInternetReachable = state.isInternetReachable;
      this.networkType = state.type;
      this.notifyListeners();
    });
  }

  /**
   * Get current network status
   */
  getStatus(): NetworkStatus {
    return {
      isConnected: this.isConnected,
      isInternetReachable: this.isInternetReachable,
      type: this.networkType,
    };
  }

  /**
   * Check if device is online with internet access
   */
  isOnline(): boolean {
    return this.isConnected && this.isInternetReachable !== false;
  }

  /**
   * Subscribe to network status changes
   */
  onStatusChange(callback: (status: NetworkStatus) => void): () => void {
    this.listeners.push(callback);
    // Return unsubscribe function
    return () => {
      this.listeners = this.listeners.filter((cb) => cb !== callback);
    };
  }

  private notifyListeners() {
    const status = this.getStatus();
    this.listeners.forEach((callback) => callback(status));
  }

  /**
   * Execute operation with retry logic
   * Conservative: 2 retries with exponential backoff (1s, 3s)
   */
  async executeWithRetry<T>(
    operation: () => Promise<T>,
    maxRetries: number = 2
  ): Promise<T> {
    // If offline, queue the operation and throw error
    if (!this.isOnline()) {
      const queuedOp: QueuedOperation = {
        id: `op-${Date.now()}-${Math.random()}`,
        operation,
        retries: 0,
        maxRetries,
        createdAt: Date.now(),
      };
      this.operationQueue.push(queuedOp);
      console.log(`Operation queued (offline). Queue size: ${this.operationQueue.length}`);
      throw new Error('Device is offline. Operation queued for retry when online.');
    }

    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        // Check if we're still online before each attempt
        if (!this.isOnline()) {
          throw new Error('Device went offline during retry');
        }

        console.log(`Executing operation (attempt ${attempt + 1}/${maxRetries + 1})`);
        const result = await operation();
        console.log(`Operation succeeded on attempt ${attempt + 1}`);
        return result;
      } catch (error: any) {
        lastError = error;
        console.error(`Operation failed on attempt ${attempt + 1}:`, error.message);

        // If we have retries left, wait before retrying
        if (attempt < maxRetries) {
          // Exponential backoff: 1s, 3s
          const delay = Math.pow(3, attempt) * 1000;
          console.log(`Waiting ${delay}ms before retry...`);
          await this.sleep(delay);
        }
      }
    }

    // All retries exhausted
    console.error(`Operation failed after ${maxRetries + 1} attempts`);
    throw lastError || new Error('Operation failed after all retries');
  }

  /**
   * Add operation to queue (for manual queueing)
   */
  queueOperation(operation: () => Promise<any>, maxRetries: number = 2): string {
    const queuedOp: QueuedOperation = {
      id: `op-${Date.now()}-${Math.random()}`,
      operation,
      retries: 0,
      maxRetries,
      createdAt: Date.now(),
    };
    this.operationQueue.push(queuedOp);
    console.log(`Operation manually queued. Queue size: ${this.operationQueue.length}`);
    return queuedOp.id;
  }

  /**
   * Process queued operations when network reconnects
   */
  private async processQueue() {
    if (this.operationQueue.length === 0) {
      return;
    }

    console.log(`Processing ${this.operationQueue.length} queued operations`);
    const operations = [...this.operationQueue];
    this.operationQueue = [];

    for (const queuedOp of operations) {
      try {
        // Check if we're still online
        if (!this.isOnline()) {
          console.log('Device went offline while processing queue');
          // Re-queue remaining operations
          this.operationQueue.push(queuedOp);
          continue;
        }

        console.log(`Processing queued operation ${queuedOp.id}`);
        await this.executeWithRetry(queuedOp.operation, queuedOp.maxRetries);
        console.log(`Queued operation ${queuedOp.id} completed successfully`);
      } catch (error: any) {
        console.error(`Queued operation ${queuedOp.id} failed:`, error.message);
        // Operation failed even with retries - don't re-queue
      }
    }

    console.log(`Queue processing complete. Remaining operations: ${this.operationQueue.length}`);
  }

  /**
   * Get queued operations count
   */
  getQueuedOperationsCount(): number {
    return this.operationQueue.length;
  }

  /**
   * Clear all queued operations
   */
  clearQueue() {
    console.log(`Clearing ${this.operationQueue.length} queued operations`);
    this.operationQueue = [];
  }

  /**
   * Clean up old queued operations (older than 1 hour)
   */
  cleanupOldOperations() {
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    const beforeCount = this.operationQueue.length;
    this.operationQueue = this.operationQueue.filter(
      (op) => op.createdAt > oneHourAgo
    );
    const removedCount = beforeCount - this.operationQueue.length;
    if (removedCount > 0) {
      console.log(`Cleaned up ${removedCount} old queued operations`);
    }
  }

  /**
   * Cleanup resources
   */
  destroy() {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
    }
    this.listeners = [];
    this.operationQueue = [];
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

// Singleton instance
export const networkManager = new NetworkManager();
