const ALLOWED_ERROR_CODES = new Set([
  '23502', '23503', '23505', '23514', '22P02', '42501', 'PGRST116',
  'PGRST200', 'PGRST202', 'PGRST204', 'PGRST205', 'unexpected_failure',
  'validation_failed', 'user_already_exists', 'weak_password',
  'email_address_invalid', 'bad_jwt', 'no_authorization', 'invalid_credentials',
]);

export function safeErrorCode(body) {
  const candidates = [body?.error_code, body?.code];
  return candidates.find((candidate) => typeof candidate === 'string' && ALLOWED_ERROR_CODES.has(candidate)) || 'unclassified';
}

export function formatHttpFailure(operation, status, body) {
  const label = /^[a-z0-9:_-]{1,64}$/i.test(operation) ? operation : 'request';
  const numericStatus = Number.isInteger(status) && status >= 100 && status <= 599 ? status : 'unknown';
  return `${label} failed (HTTP ${numericStatus}, code ${safeErrorCode(body)}); response details suppressed.`;
}

export function formatSdkFailure(operation, error) {
  const status = Number(error?.status ?? error?.statusCode);
  return formatHttpFailure(operation, status, error);
}

export function formatSupabaseStartFailure(code, signal) {
  const status = Number.isInteger(code) ? `exit ${code}` : `signal ${/^[A-Z0-9]+$/.test(signal || '') ? signal : 'unknown'}`;
  return `Supabase CLI start failed (${status}); startup output was suppressed because it can contain generated credentials.`;
}
