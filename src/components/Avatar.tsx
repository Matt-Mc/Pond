import React from 'react';
import { View, Text, ViewStyle } from 'react-native';
import LazyImage from './LazyImage';

interface AvatarProps {
  avatarUrl?: string | null;
  displayName: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  style?: ViewStyle;
}

const sizeClasses = {
  xs: 'w-8 h-8',
  sm: 'w-10 h-10',
  md: 'w-12 h-12',
  lg: 'w-20 h-20',
  xl: 'w-24 h-24',
};

const textSizeClasses = {
  xs: 'text-xs',
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-xl',
  xl: 'text-2xl',
};

export default function Avatar({ avatarUrl, displayName, size = 'md', className = '', style }: AvatarProps) {
  const initials = displayName.slice(0, 2).toUpperCase();
  const sizeClass = sizeClasses[size];
  const textSize = textSizeClasses[size];

  return (
    <View
      className={`${sizeClass} rounded-full bg-[#dceade] items-center justify-center overflow-hidden ${className}`}
      style={style}
    >
      {avatarUrl ? (
        <LazyImage
          source={{ uri: avatarUrl }}
          className="w-full h-full"
          style={{ resizeMode: 'cover' }}
        />
      ) : (
        <Text className={`text-[#254c38] font-bold ${textSize}`}>{initials}</Text>
      )}
    </View>
  );
}
