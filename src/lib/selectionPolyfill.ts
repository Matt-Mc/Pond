/**
 * Polyfill to fix "IndexSizeError: Selection.getRangeAt: 0 is out of range"
 *
 * This error occurs when code tries to access Selection.getRangeAt(0) when no ranges exist.
 * This is a common issue with React Native Web's TextInput implementation on web platforms.
 *
 * This polyfill patches the getRangeAt method to safely handle the case when rangeCount is 0.
 */

if (typeof window !== 'undefined' && window.getSelection) {
  const originalGetRangeAt = Selection.prototype.getRangeAt;

  Selection.prototype.getRangeAt = function(index: number): Range {
    try {
      // Check if the requested index is valid
      if (index < 0 || index >= this.rangeCount) {
        // Create and return an empty range instead of throwing an error
        const range = document.createRange();
        return range;
      }
      return originalGetRangeAt.call(this, index);
    } catch (error) {
      // Fallback: create and return an empty range
      console.warn('Selection.getRangeAt error caught and handled:', error);
      const range = document.createRange();
      return range;
    }
  };
}
