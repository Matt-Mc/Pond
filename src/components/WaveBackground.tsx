import React from 'react';
import { View, ViewProps } from 'react-native';
import PondScene from './PondScene';
export default function WaveBackground({ children, style, className }: ViewProps & { className?: string }) {
  return <View className={className} style={[{ position: 'relative', overflow: 'hidden' }, style]}>
    <PondScene variant="quiet" />
    {children}
  </View>;
}
