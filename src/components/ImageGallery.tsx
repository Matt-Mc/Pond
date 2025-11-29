import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, Modal, Platform, ScrollView, Image, Dimensions } from 'react-native';
import LazyImage from './LazyImage';

interface ImageGalleryProps {
  imageUrls: string | string[];
}

export default function ImageGallery({ imageUrls }: ImageGalleryProps) {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [imageHeight, setImageHeight] = useState<number>(300); // Default height

  const urls = Array.isArray(imageUrls) ? imageUrls : [imageUrls];
  const MAX_HEIGHT = 510; // Reduced by ~15% from 600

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
    setSelectedImage(url);
  };

  const closeFullScreen = () => {
    setSelectedImage(null);
  };

  return (
    <>
      {/* Horizontal slider for images */}
      {/* Images */}
      {urls.length > 0 && (
        <View className="mb-3">
          {urls.length === 1 ? (
            /* Single Image - Dynamic Height */
            <TouchableOpacity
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
            </TouchableOpacity>
          ) : (
            /* Multiple Images - Carousel */
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={Platform.OS === 'web'}
              contentContainerStyle={{ gap: 12, paddingRight: 20 }}
              style={Platform.OS === 'web' ? { paddingBottom: 10 } : {}}
            >
              {urls.map((url, index) => (
                <TouchableOpacity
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
                </TouchableOpacity>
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
        visible={selectedImage !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={closeFullScreen}
      >
        <TouchableOpacity
          className="flex-1 bg-black/95 items-center justify-center"
          activeOpacity={1}
          onPress={closeFullScreen}
        >
          {selectedImage && (
            <LazyImage
              source={{ uri: selectedImage }}
              style={{
                width: '90%',
                height: '90%',
              }}
              resizeMode="contain"
            />
          )}
        </TouchableOpacity>
      </Modal>
    </>
  );
}
