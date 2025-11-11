/**
 * Session Timeout Utility
 *
 * Provides timeout protection for Supabase auth operations to prevent
 * indefinite hanging when checking session validity or refreshing tokens.
 */

export class SessionTimeoutError extends Error {
  constructor(message: string = 'Session operation timed out') {
    super(message);
    this.name = 'SessionTimeoutError';
  }
}

/**
 * Wraps an async operation with a timeout
 *
 * @param promise - The async operation to execute
 * @param timeoutMs - Timeout duration in milliseconds (default: 2000ms)
 * @param timeoutError - Custom error message for timeout
 * @returns Promise that rejects if timeout is exceeded
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number = 2000,
  timeoutError?: string
): Promise<T> {
  let timeoutId: NodeJS.Timeout;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new SessionTimeoutError(timeoutError || `Operation timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    const result = await Promise.race([promise, timeoutPromise]);
    clearTimeout(timeoutId!);
    return result;
  } catch (error) {
    clearTimeout(timeoutId!);
    throw error;
  }
}

/**
 * Type guard to check if an error is a SessionTimeoutError
 */
export function isSessionTimeoutError(error: unknown): error is SessionTimeoutError {
  return error instanceof SessionTimeoutError;
}
