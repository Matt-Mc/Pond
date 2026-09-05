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
  const [modalDimensions, setModalDimensions] = useState<{ width: number; height: number }>({ width: 600, height: 520 });

  const urls = Array.isArray(imageUrls) ? imageUrls : [imageUrls];
  const MAX_HEIGHT = 510; // Reduced by ~15% from 600
  const selectedImage = selectedImageIndex !== null ? urls[selectedImageIndex] : null;
  
  // Calculate modal dimensions to ensure it's always larger than post images
  useEffect(() => {
    const calculateModalDimensions = () => {
      const screenWidth = Dimensions.get('window').width;
      const screenHeight = Dimensions.get('window').height;
      
      // For single images: ensure modal is at least 1.3x larger than post image
      // For multiple images: ensure modal is at least 1.3x larger than post image (204px)
      const postImageHeight = urls.length === 1 ? imageHeight : 204;
      const minModalHeight = Math.max(postImageHeight * 1.3, 600); // At least 1.3x larger, minimum 600px
      
      // Use 95% of screen dimensions, but ensure it's larger than post image
      const modalWidth = Math.min(screenWidth * 0.95, 1200); // Max 1200px width
      const modalHeight = Math.min(
        Math.max(minModalHeight, screenHeight * 0.9), // At least minModalHeight, up to 90% of screen
        screenHeight * 0.95 // Cap at 95% of screen height
      );
      
      setModalDimensions({ width: modalWidth, height: modalHeight });
    };

    calculateModalDimensions();
    
    // Listen for dimension changes (useful for web window resizing)
    const subscription = Dimensions.addEventListener('change', calculateModalDimensions);
    
    return () => {
      subscription?.remove();
    };
  }, [imageHeight, urls.length]);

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
            height: modalDimensions.height, 
            width: modalDimensions.width, 
            maxWidth: '95%',
            justifyContent: 'center', 
            alignItems: 'center' 
          }}
        >
          <ModalBody 
            className="p-0"
            style={{ height: modalDimensions.height, width: '100%' }}
            contentContainerStyle={{ 
              height: modalDimensions.height,
              alignItems: 'center', 
              justifyContent: 'center',
              width: '100%'
            }}
          >
            <Pressable
              className="w-full h-full items-center justify-center"
              style={{ height: modalDimensions.height, width: '100%', justifyContent: 'center', alignItems: 'center' }}
              onPress={closeFullScreen}
            >
              {selectedImage && (
                <LazyImage
                  source={{ uri: selectedImage }}
                  style={{
                    width: '95%',
                    maxWidth: '95%',
                    height: '95%',
                    maxHeight: modalDimensions.height * 0.95,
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
                      top: modalDimensions.height / 2 - 24, // Center of modal height minus half arrow height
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
                      top: modalDimensions.height / 2 - 24, // Center of modal height minus half arrow height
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
            accessibilityLabel="Close image"
            className="absolute top-4 right-4 bg-white/20 rounded-full w-11 h-11 items-center justify-center z-20"
          >
            <Text className="text-white text-lg">✕</Text>
          </ModalCloseButton>
        </ModalContent>
      </Modal>
    </>
  );
}
