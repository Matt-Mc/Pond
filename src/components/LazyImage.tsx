import React from 'react';
import { Image, ImageProps, Platform } from 'react-native';

/**
 * LazyImage component that adds lazy loading support for images
 * On web, it uses the native loading="lazy" attribute
 * On native platforms, it behaves like a regular Image
 */
export default function LazyImage(props: ImageProps) {
  if (Platform.OS === 'web') {
    // For web, add the loading="lazy" attribute via accessibilityLabel workaround
    // and pass it through to the DOM element
    return (
      <Image
        {...props}
        // @ts-ignore - loading attribute exists on web
        loading="lazy"
      />
    );
  }

  // For native platforms, render regular Image
  return <Image {...props} />;
}
