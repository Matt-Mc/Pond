const pendingInvite = 'pond.pendingConnectionInvite';

export function initialInviteKey(): string | null {
  if (typeof window === 'undefined' || !window.location) return null;
  const match = /^\/invite\/([^/]*)\/?$/.exec(window.location.pathname);
  if (match) return match[1] || 'invalid';
  try { return window.sessionStorage.getItem(pendingInvite); }
  catch { return null; }
}

export function inviteReturnUrl(key: string): string {
  // Keep the return path on this origin, including when storage is unavailable.
  try { window.sessionStorage.setItem(pendingInvite, key); } catch { /* URL carries it too. */ }
  return new URL('/invite/' + encodeURIComponent(key), window.location.origin).href;
}

export function clearInviteReturn() {
  if (typeof window === 'undefined' || !window.location) return;
  try { window.sessionStorage.removeItem(pendingInvite); } catch { /* Storage is optional. */ }
  window.history.replaceState({}, '', '/');
}
