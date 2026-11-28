import React, { useEffect, useState } from 'react';
import { AppState, Image, ImageProps, Platform, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { downloadPostPhoto } from '../lib/storage';
import { useAuth } from '../lib/AuthContext';
import LazyImage from './LazyImage';

function nativeImageUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read photo'));
    reader.readAsDataURL(blob);
  });
}

export default function PrivatePostImage({ reference, style, onAspectRatio, ...props }: Omit<ImageProps, 'source'> & {
  reference: string;
  onAspectRatio?: (ratio: number) => void;
}) {
  const { user } = useAuth();
  const viewer = user?.id;
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState !== 'background');
  const [photo, setPhoto] = useState<{ viewer: string; reference: string; uri?: string } | null>(null);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setActive(state === 'active'));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    setPhoto(null);
    if (!viewer || !active || !focused) return;
    const controller = new AbortController();
    let localUrl: string | undefined;
    async function load(viewerId: string) {
      try {
        const blob = await downloadPostPhoto(reference, controller.signal);
        if (controller.signal.aborted) return;
        const uri = Platform.OS === 'web' ? (localUrl = URL.createObjectURL(blob)) : await nativeImageUri(blob);
        if (!controller.signal.aborted) setPhoto({ viewer: viewerId, reference, uri });
      } catch {
        if (!controller.signal.aborted) setPhoto({ viewer: viewerId, reference });
      }
    }
    void load(viewer);
    return () => {
      controller.abort();
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [reference, viewer, focused, active]);

  const current = focused && active && photo?.viewer === viewer && photo?.reference === reference ? photo : null;
  const uri = current?.uri;
  useEffect(() => {
    if (!uri || !onAspectRatio) return;
    let relevant = true;
    Image.getSize(uri, (width, height) => {
      if (relevant && width > 0 && height > 0) onAspectRatio(width / height);
    }, () => { /* Use the gallery's default proportions when sizing fails. */ });
    return () => { relevant = false; };
  }, [uri, onAspectRatio]);
  if (current?.uri) return <LazyImage {...props} style={style} source={{ uri: current.uri }} accessibilityLabel="Post photo" />;
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
    <Text className="text-pond-subtext">{current ? 'Photo unavailable' : 'Loading photo…'}</Text>
  </View>;
}
