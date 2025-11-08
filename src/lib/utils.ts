/**
 * Formats a timestamp into a human-readable relative time string
 * @param dateString - ISO date string to format
 * @returns Formatted time string (e.g., "Just now", "5m ago", "3h ago", "2d ago", or full date)
 */
export function formatTimestamp(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) {
    return 'Just now';
  } else if (diffMins < 60) {
    return `${diffMins}m ago`;
  } else if (diffHours < 24) {
    return `${diffHours}h ago`;
  } else if (diffDays < 7) {
    return `${diffDays}d ago`;
  } else {
    return date.toLocaleDateString();
  }
}

/**
 * Gets initials from a display name (first 2 characters, uppercased)
 * @param displayName - User's display name
 * @returns Initials (e.g., "JD" for "John Doe")
 */
export function getInitials(displayName: string): string {
  return displayName.slice(0, 2).toUpperCase();
}
