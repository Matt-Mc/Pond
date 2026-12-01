import PondScreen, { PondScrollView } from './PondScreen';
import React from 'react';
import { Image, Platform, Text, TouchableOpacity, View } from 'react-native';
import { LOGO_IMAGE } from '../constants/assets';
import FloatingLogoMark from './FloatingLogoMark';
import { usePondTheme } from '../lib/theme/PondThemeContext';

interface PublicPageShellProps {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
  variant?: 'hero' | 'quiet';
}

export default function PublicPageShell({
  title,
  onBack,
  children,
  variant = 'quiet',
}: PublicPageShellProps) {
  const Container = PondScreen;
  const { palette } = usePondTheme();

  return (
    <Container variant={variant} style={{ flex: 1, backgroundColor: palette.page }}>
      <PondScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 20,
          paddingTop: Platform.OS === 'web' ? 48 : 28,
          paddingBottom: 40,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ width: '100%', maxWidth: variant === 'hero' ? 540 : 900, alignSelf: 'center' }}>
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
              accessibilityRole="button"
              onPress={onBack}
              className="web:focus-visible:outline-offset-[-4px]"
              style={{
                backgroundColor: palette.surface,
                borderWidth: 1,
                borderColor: palette.border,
                borderRadius: 999,
                paddingHorizontal: 14,
                paddingVertical: 8,
              }}
            >
              <Text
                style={{
                  color: palette.textSoft,
                  fontSize: 14,
                  fontWeight: '600',
                }}
              >
                Back
              </Text>
            </TouchableOpacity>

            <View style={{
              flexDirection: 'row', alignItems: 'center', backgroundColor: palette.surface,
              borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6,
            }}>
              <Image
                source={LOGO_IMAGE}
                style={{ width: 28, height: 28 }}
                resizeMode="contain"
              />
              <Text
                style={{
                  fontSize: 20,
                  fontWeight: '600',
                  color: palette.textSoft,
                  marginLeft: 10,
                  letterSpacing: 1,
                }}
              >
                pond
              </Text>
            </View>
          </View>

          <View style={{ alignItems: 'center', marginBottom: 20 }}>
            <FloatingLogoMark size={variant === 'hero' ? 130 : 90} />
          </View>

          <View
            style={{
              backgroundColor: palette.surface,
              borderWidth: 1,
              borderColor: palette.border,
              borderRadius: 32,
              paddingHorizontal: 24,
              paddingVertical: 28,
              shadowColor: palette.accent,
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
                color: palette.text,
                marginBottom: 18,
              }}
            >
              {title}
            </Text>
            {children}
          </View>
        </View>
      </PondScrollView>
    </Container>
  );
}
