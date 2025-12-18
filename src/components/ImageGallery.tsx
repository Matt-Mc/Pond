import React, { useState, useEffect } from 'react';
import { View, Text, Platform, ScrollView, Image, Dimensions } from 'react-native';
import LazyImage from './LazyImage';
import { Pressable } from '../../components/ui/pressable';
import { 
  Modal, 
  ModalBackdrop, 
  ModalContent, 
  ModalCloseButton,
  ModalBody 
} from '../../components/ui/modal';

interface ImageGalleryProps {
  imageUrls: string | string[];
}

export default function ImageGallery({ imageUrls }: ImageGalleryProps) {
  const [selectedImageIndex, setSelectedImageIndex] = useState<number | null>(null);
  const [imageHeight, setImageHeight] = useState<number>(300); // Default height

  const urls = Array.isArray(imageUrls) ? imageUrls : [imageUrls];
  const MAX_HEIGHT = 510; // Reduced by ~15% from 600
  const selectedImage = selectedImageIndex !== null ? urls[selectedImageIndex] : null;

  useEffect(() => {
    if (urls.length === 1) {
      Image.getSize(urls[0], (width, height) => {
        // Calculate aspect ratio
        const aspectRatio = width / height;
        // Get screen width (approximate for container width, usually screen width minus padding)
        // We can assume a max container width of roughly the screen width minus margins
        const screenWidth = Dimensions.get('window').width;
        const containerWidth = Math.min(screenWidth - 48, 800); // 48 for padding, 800 max width

        // Calculate height needed to contain the image at full width
        const calculatedHeight = containerWidth / aspectRatio;

        // Clamp to max height
        setImageHeight(Math.min(calculatedHeight, MAX_HEIGHT));
      }, (error) => {
        console.error("Failed to get image size", error);
      });
    }
  }, [urls]);

  const openFullScreen = (url: string) => {
    const index = urls.indexOf(url);
    setSelectedImageIndex(index >= 0 ? index : null);
  };

  const closeFullScreen = () => {
    setSelectedImageIndex(null);
  };

  const goToPrevious = () => {
    if (selectedImageIndex !== null && selectedImageIndex > 0) {
      setSelectedImageIndex(selectedImageIndex - 1);
    }
  };

  const goToNext = () => {
    if (selectedImageIndex !== null && selectedImageIndex < urls.length - 1) {
      setSelectedImageIndex(selectedImageIndex + 1);
    }
  };

  return (
    <>
      {/* Horizontal slider for images */}
      {/* Images */}
      {urls.length > 0 && (
        <View className="mb-3">
          {urls.length === 1 ? (
            /* Single Image - Dynamic Height */
            <Pressable
              onPress={() => openFullScreen(urls[0])}
              className="bg-pond-surface rounded-xl overflow-hidden border border-pond-sand/30 w-full"
              style={{ height: imageHeight }}
            >
              <LazyImage
                source={{ uri: urls[0] }}
                style={{
                  width: '100%',
                  height: '100%',
                  borderRadius: 12,
                }}
                resizeMode="contain"
              />
            </Pressable>
          ) : (
            /* Multiple Images - Carousel */
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={Platform.OS === 'web'}
              contentContainerStyle={{ gap: 12, paddingRight: 20 }}
              style={Platform.OS === 'web' ? { paddingBottom: 10 } : {}}
            >
              {urls.map((url, index) => (
                <Pressable
                  key={index}
                  onPress={() => openFullScreen(url)}
                  className="bg-pond-sand/20 rounded-xl overflow-hidden border border-pond-sand/30"
                  style={{ width: 272, height: 204 }}
                >
                  <LazyImage
                    source={{ uri: url }}
                    style={{
                      width: '100%',
                      height: '100%',
                      borderRadius: 12,
                    }}
                    resizeMode="cover"
                  />
                  {/* Image indicator */}
                  <View className="absolute bottom-2 right-2 bg-slate-800/80 px-2 py-1 rounded">
                    <Text className="text-white text-xs">
                      {index + 1}/{urls.length}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          )}

          {urls.length > 1 && (
            <Text className="text-pond-subtext text-xs mt-2 ml-1">
              {urls.length} images • Swipe to see all
            </Text>
          )}
        </View>
      )}

      {/* Full-screen modal */}
      <Modal
        isOpen={selectedImage !== null}
        onClose={closeFullScreen}
        size="full"
      >
        <ModalBackdrop />
        <ModalContent 
          className="bg-black/95 border-0 p-0"
          style={{ 
            height: 520, 
            width: '90%', 
            maxWidth: 600,
            justifyContent: 'center', 
            alignItems: 'center' 
          }}
        >
          <ModalBody 
            className="p-0"
            style={{ height: 520, width: '100%' }}
            contentContainerStyle={{ 
              height: 520,
              alignItems: 'center', 
              justifyContent: 'center',
              width: '100%'
            }}
          >
            <Pressable
              className="w-full h-full items-center justify-center"
              style={{ height: 520, width: '100%', justifyContent: 'center', alignItems: 'center' }}
              onPress={closeFullScreen}
            >
              {selectedImage && (
                <LazyImage
                  source={{ uri: selectedImage }}
                  style={{
                    width: '90%',
                    maxWidth: '90%',
                    height: '90%',
                    maxHeight: 468, // 90% of 520px
                  }}
                  resizeMode="contain"
                />
              )}
            </Pressable>
            
            {/* Navigation arrows - only show if multiple images */}
            {urls.length > 1 && selectedImageIndex !== null && (
              <>
                {/* Left arrow */}
                {selectedImageIndex > 0 && (
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      goToPrevious();
                    }}
                    className="absolute bg-white/20 hover:bg-white/30 rounded-full w-12 h-12 items-center justify-center z-10"
                    style={{ 
                      left: 16, 
                      top: 260 - 24, // Center of 520px height minus half arrow height
                    }}
                  >
                    <Text className="text-white text-2xl font-bold">‹</Text>
                  </Pressable>
                )}
                
                {/* Right arrow */}
                {selectedImageIndex < urls.length - 1 && (
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      goToNext();
                    }}
                    className="absolute bg-white/20 hover:bg-white/30 rounded-full w-12 h-12 items-center justify-center z-10"
                    style={{ 
                      right: 16, 
                      top: 260 - 24, // Center of 520px height minus half arrow height
                    }}
                  >
                    <Text className="text-white text-2xl font-bold">›</Text>
                  </Pressable>
                )}
                
                {/* Image counter */}
                <View 
                  className="absolute bg-black/60 px-3 py-1.5 rounded-full"
                  style={{
                    bottom: 16,
                    alignSelf: 'center',
                  }}
                >
                  <Text className="text-white text-sm font-medium">
                    {selectedImageIndex + 1} / {urls.length}
                  </Text>
                </View>
              </>
            )}
          </ModalBody>
          <ModalCloseButton 
            onPress={closeFullScreen}
            className="absolute top-4 right-4 bg-white/20 rounded-full w-10 h-10 items-center justify-center z-20"
          >
            <Text className="text-white text-lg">✕</Text>
          </ModalCloseButton>
        </ModalContent>
      </Modal>
    </>
  );
}
