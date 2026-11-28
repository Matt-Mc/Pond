import React, { useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import PrivatePostImage from './PrivatePostImage';
import { Pressable } from '../../components/ui/pressable';
import { Modal, ModalBackdrop, ModalContent, ModalCloseButton } from '../../components/ui/modal';

interface ImageGalleryProps {
  imageUrls: string[];
  aspectRatio: number;
  onSinglePhotoRatio: (ratio: number) => void;
}

export default function ImageGallery({ imageUrls, aspectRatio, onSinglePhotoRatio }: ImageGalleryProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const { width, height } = useWindowDimensions();
  const count = imageUrls.length;
  const single = count === 1;
  const current = selected === null ? undefined : imageUrls[selected];

  const tile = (index: number) => {
    const overflow = index === 3 ? count - 4 : 0;
    return <Pressable key={index} accessibilityLabel={`Open photo ${index + 1} of ${count}`}
      onPress={() => setSelected(index)} className="flex-1 overflow-hidden bg-pond-surface-muted">
      <PrivatePostImage reference={imageUrls[index]} onAspectRatio={single ? onSinglePhotoRatio : undefined}
        style={{ width: '100%', height: '100%' }} resizeMode="cover" />
      {overflow > 0 && <View pointerEvents="none" className="absolute inset-0 items-center justify-center bg-black/50">
        <Text className="text-white text-2xl font-heading font-semibold">+{overflow}</Text>
      </View>}
    </Pressable>;
  };

  return <>
    <View className={`w-full overflow-hidden gap-1 ${count >= 4 ? 'flex-col' : 'flex-row'}`}
      style={{ aspectRatio: single ? aspectRatio : count === 2 ? 1.6 : 1.4 }}>
      {single ? tile(0) : count >= 4 ? <>
        <View className="flex-1 flex-row gap-1">{tile(0)}{tile(1)}</View>
        <View className="flex-1 flex-row gap-1">{tile(2)}{tile(3)}</View>
      </> : <>
        <View className="flex-1 gap-1">
          {tile(0)}
        </View>
        <View className="flex-1 gap-1">
          {tile(1)}
          {count === 3 && tile(2)}
        </View>
      </>}
    </View>

    <Modal useRNModal isOpen={!!current} onClose={() => setSelected(null)} size="full">
      <ModalBackdrop />
      <ModalContent className="bg-black/95 border-0 p-0" style={{ width: Math.min(width * 0.95, 1200), height: height * 0.92 }}>
        {current && selected !== null && <>
          <Pressable onPress={() => setSelected(null)} accessibilityLabel="Dismiss expanded photo"
            className="flex-1 items-center justify-center">
            <PrivatePostImage key={current} reference={current} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
          </Pressable>
          {selected > 0 && <Pressable accessibilityLabel="Previous photo" onPress={() => setSelected(selected - 1)}
            className="absolute left-3 top-1/2 -mt-6 bg-black/60 rounded-full w-12 h-12 items-center justify-center">
            <Text className="text-white text-2xl">‹</Text>
          </Pressable>}
          {selected < count - 1 && <Pressable accessibilityLabel="Next photo" onPress={() => setSelected(selected + 1)}
            className="absolute right-3 top-1/2 -mt-6 bg-black/60 rounded-full w-12 h-12 items-center justify-center">
            <Text className="text-white text-2xl">›</Text>
          </Pressable>}
          {count > 1 && <View className="absolute bottom-4 self-center bg-black/60 rounded-full px-3 py-1">
            <Text className="text-white text-sm">{selected + 1} / {count}</Text>
          </View>}
        </>}
        <ModalCloseButton onPress={() => setSelected(null)} accessibilityLabel="Close image"
          className="absolute top-3 right-3 bg-black/60 rounded-full w-11 h-11 items-center justify-center">
          <Text className="text-white text-lg">✕</Text>
        </ModalCloseButton>
      </ModalContent>
    </Modal>
  </>;
}
