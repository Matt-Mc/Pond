import React, { useEffect, useState } from 'react';
import { View, Text, Platform } from 'react-native';
import { usePWADetection } from '../lib/usePWADetection';
import { Button, ButtonText } from '../../components/ui/button';
import { Pressable } from '../../components/ui/pressable';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function InstallPWA() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const { isPWA } = usePWADetection();

  useEffect(() => {
    // Only run on web platform
    if (Platform.OS !== 'web') return;

    // Never show install prompt if already running as installed PWA
    if (isPWA) {
      return;
    }

    // Check if already shown this session
    if (typeof sessionStorage !== 'undefined') {
      if (sessionStorage.getItem('pwa-prompt-shown')) {
        return;
      }
    }

    // Check if dismissed recently (within 7 days)
    if (typeof localStorage !== 'undefined') {
      const dismissedTime = localStorage.getItem('pwa-install-dismissed');
      if (dismissedTime) {
        const daysSinceDismissal = (Date.now() - parseInt(dismissedTime)) / (1000 * 60 * 60 * 24);
        if (daysSinceDismissal < 7) {
          return;
        }
      }
    }

    // Listen for the beforeinstallprompt event
    const handleBeforeInstallPrompt = (e: Event) => {
      // Prevent the mini-infobar from appearing on mobile
      e.preventDefault();

      // Stash the event so it can be triggered later
      setDeferredPrompt(e as BeforeInstallPromptEvent);

      // Show install prompt after a short delay (better UX)
      setTimeout(() => {
        setShowInstallPrompt(true);
        // Mark as shown in this session
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.setItem('pwa-prompt-shown', 'true');
        }
      }, 3000);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Check if app was installed
    window.addEventListener('appinstalled', () => {
      setShowInstallPrompt(false);
      setDeferredPrompt(null);
      console.log('PWA was installed');
    });

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, [isPWA]);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    // Show the install prompt
    await deferredPrompt.prompt();

    // Wait for the user to respond to the prompt
    const { outcome } = await deferredPrompt.userChoice;

    if (outcome === 'accepted') {
      console.log('User accepted the install prompt');
    } else {
      console.log('User dismissed the install prompt');
    }

    // Clear the deferredPrompt
    setDeferredPrompt(null);
    setShowInstallPrompt(false);
  };

  const handleDismiss = () => {
    setShowInstallPrompt(false);

    // Show again after 7 days
    const dismissTime = Date.now();
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('pwa-install-dismissed', dismissTime.toString());
    }
  };

  const handleNeverShow = () => {
    setShowInstallPrompt(false);

    // Never show again (set far future date)
    const neverShowTime = Date.now() + (365 * 24 * 60 * 60 * 1000); // 1 year from now
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('pwa-install-dismissed', neverShowTime.toString());
    }
  };

  // Don't render anything if we shouldn't show the prompt
  if (!showInstallPrompt || Platform.OS !== 'web') {
    return null;
  }

  return (
    <View className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 bg-pond-surface border border-pond-border rounded-3xl shadow-soft-md p-4 z-50">
      <View className="flex-row items-start justify-between mb-2">
        <Text className="text-pond-text text-lg font-heading font-semibold flex-1">Install Pond</Text>
        <Pressable
          onPress={handleDismiss}
          className="ml-2 min-w-[44px] min-h-[44px] items-center justify-center"
          accessibilityLabel="Dismiss install prompt"
        >
          <Text className="text-pond-subtext text-xl">×</Text>
        </Pressable>
      </View>

      <Text className="text-pond-text mb-4">
        Install Pond on your device for a better experience. Access it quickly from your home screen!
      </Text>

      <View className="flex-row gap-2 mb-2">
        <Button
          onPress={handleInstallClick}
          className="flex-1 bg-primary-500 py-3 px-4 rounded-lg"
          accessibilityLabel="Install app"
        >
          <ButtonText className="text-white text-center font-semibold">Install</ButtonText>
        </Button>

        <Button
          onPress={handleDismiss}
          variant="outline"
          action="secondary"
          className="flex-1 bg-pond-surface-muted py-3 px-4 rounded-lg"
          accessibilityLabel="Not now"
        >
          <ButtonText className="text-pond-text text-center font-semibold">Not Now</ButtonText>
        </Button>
      </View>

      <Pressable
        onPress={handleNeverShow}
        className="py-2"
        accessibilityLabel="Don't show again"
      >
        <Text className="text-pond-subtext text-center text-sm font-body">Don't show again</Text>
      </Pressable>
    </View>
  );
}
