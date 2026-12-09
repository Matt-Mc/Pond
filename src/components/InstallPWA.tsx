import React, { useEffect, useState } from 'react';
import { View, Text, Platform } from 'react-native';
import { usePWADetection } from '../lib/usePWADetection';
import { Button, ButtonText, Pressable } from './ui';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
const KEY = 'pwa-install-dismissed';

export default function InstallPWA() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const { isPWA } = usePWADetection();

  useEffect(() => {
    if (Platform.OS !== 'web' || isPWA) return;
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('pwa-prompt-shown')) return;
    const dismissed = typeof localStorage !== 'undefined' ? Number(localStorage.getItem(KEY) || 0) : 0;
    if (dismissed && (Date.now() - dismissed) / 86_400_000 < 7) return;

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallEvent);
      setTimeout(() => {
        setVisible(true);
        if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('pwa-prompt-shown', 'true');
      }, 3000);
    };
    const onInstalled = () => { setVisible(false); setPrompt(null); };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [isPWA]);

  const dismiss = (days = 0) => {
    setVisible(false);
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, String(Date.now() + days * 86_400_000));
  };

  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    await prompt.userChoice;
    setPrompt(null);
    setVisible(false);
  };

  if (!visible || Platform.OS !== 'web') return null;
  return (
    <View className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-96 bg-pond-surface border border-pond-border rounded-3xl shadow-soft-md p-4 z-50">
      <View className="flex-row items-start justify-between mb-2">
        <Text className="text-pond-text text-lg font-heading font-semibold flex-1">Install Pond</Text>
        <Pressable onPress={() => dismiss(0)} className="ml-2 min-w-[44px] min-h-[44px] items-center justify-center" accessibilityLabel="Dismiss install prompt">
          <Text className="text-pond-subtext text-xl">×</Text>
        </Pressable>
      </View>
      <Text className="text-pond-text mb-4">Install Pond on your device for a better experience. Access it quickly from your home screen!</Text>
      <View className="flex-row gap-2 mb-2">
        <Button onPress={install} className="flex-1 bg-pond-action py-3 px-4 rounded-lg" accessibilityLabel="Install app">
          <ButtonText className="text-white text-center font-semibold">Install</ButtonText>
        </Button>
        <Button onPress={() => dismiss(0)} variant="outline" className="flex-1 bg-pond-surface-muted py-3 px-4 rounded-lg" accessibilityLabel="Not now">
          <ButtonText className="text-pond-text text-center font-semibold">Not Now</ButtonText>
        </Button>
      </View>
      <Pressable onPress={() => dismiss(365)} className="py-2" accessibilityLabel="Don't show again">
        <Text className="text-pond-subtext text-center text-sm font-body">Don't show again</Text>
      </Pressable>
    </View>
  );
}
