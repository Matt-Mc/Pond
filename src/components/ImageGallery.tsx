import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Modal, Platform, ScrollView } from 'react-native';
import LazyImage from './LazyImage';

interface ImageGalleryProps {
  imageUrls: string | string[];
}

export default function ImageGallery({ imageUrls }: ImageGalleryProps) {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  const urls = Array.isArray(imageUrls) ? imageUrls : [imageUrls];

  const openFullScreen = (url: string) => {
    setSelectedImage(url);
  };

  const closeFullScreen = () => {
    setSelectedImage(null);
  };

  return (
    <>
      {/* Horizontal slider for images */}
      {urls.length > 0 && (
        <View className="mb-3">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={Platform.OS === 'web'}
            contentContainerStyle={{ gap: 8 }}
            style={Platform.OS === 'web' ? { paddingBottom: 10 } : {}}
          >
            {urls.map((url, index) => (
              <TouchableOpacity
                key={index}
                onPress={() => openFullScreen(url)}
                className="bg-slate-950 rounded"
                style={{ width: 300 }}
              >
                <LazyImage
                  source={{ uri: url }}
                  style={{
                    width: 300,
                    height: 200,
                    borderRadius: 4,
                  }}
                  resizeMode="contain"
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
          {urls.length > 1 && (
            <Text className="text-slate-400 text-xs mt-2">
              {urls.length} images • Swipe to see all • Tap to view full screen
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
