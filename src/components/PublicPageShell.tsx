import React from 'react';
import { Image, Platform, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LOGO_IMAGE } from '../constants/assets';
import FloatingLogoMark from './FloatingLogoMark';

interface PublicPageShellProps {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
}

export default function PublicPageShell({
  title,
  onBack,
  children,
}: PublicPageShellProps) {
  const Container = Platform.OS === 'web' ? View : SafeAreaView;

  return (
    <Container style={{ flex: 1, backgroundColor: '#FAF7F0' }}>
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: '#FAF7F0',
        }}
      >
        <View
          style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            height: '60%',
            backgroundColor: '#F5EDE0',
            opacity: 0.55,
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: 110,
            left: -40,
            width: 180,
            height: 180,
            borderRadius: 90,
            backgroundColor: '#E8DCC4',
            opacity: 0.65,
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: 210,
            right: -20,
            width: 130,
            height: 130,
            borderRadius: 65,
            backgroundColor: '#E8DCC4',
            opacity: 0.45,
          }}
        />
      </View>

      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 20,
          paddingTop: Platform.OS === 'web' ? 48 : 28,
          paddingBottom: 40,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ width: '100%', maxWidth: 900, alignSelf: 'center' }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 28,
              gap: 16,
            }}
          >
            <TouchableOpacity
              onPress={onBack}
              style={{
                backgroundColor: '#FFF8EE',
                borderWidth: 1,
                borderColor: '#E5D6C3',
                borderRadius: 999,
                paddingHorizontal: 14,
                paddingVertical: 8,
              }}
            >
              <Text
                style={{
                  color: '#7A6B5A',
                  fontSize: 14,
                  fontWeight: '600',
                }}
              >
                Back
              </Text>
            </TouchableOpacity>

            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Image
                source={LOGO_IMAGE}
                style={{ width: 28, height: 28 }}
                resizeMode="contain"
              />
              <Text
                style={{
                  fontSize: 20,
                  fontWeight: '600',
                  color: '#6B5B4F',
                  marginLeft: 10,
                  letterSpacing: 1,
                }}
              >
                pond
              </Text>
            </View>
          </View>

          <View style={{ alignItems: 'center', marginBottom: 20 }}>
            <FloatingLogoMark size={150} />
          </View>

          <View
            style={{
              backgroundColor: 'rgba(255, 252, 246, 0.92)',
              borderWidth: 1,
              borderColor: '#E5D6C3',
              borderRadius: 32,
              paddingHorizontal: 24,
              paddingVertical: 28,
              shadowColor: '#8B7355',
              shadowOffset: { width: 0, height: 8 },
              shadowOpacity: 0.08,
              shadowRadius: 24,
              elevation: 6,
            }}
          >
            <Text
              style={{
                fontSize: 34,
                fontWeight: '700',
                color: '#5D4E37',
                marginBottom: 18,
              }}
            >
              {title}
            </Text>
            {children}
          </View>
        </View>
      </ScrollView>
    </Container>
  );
}
