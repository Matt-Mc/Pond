import React from 'react';
import { Text, View } from 'react-native';
import { Button, ButtonText } from '../../components/ui/button';

export default function RequestNotice({ message, onRetry, busy = false }: {
  message: string; onRetry: () => void; busy?: boolean;
}) {
  return (
    <View accessibilityRole="alert" className="w-full max-w-3xl self-center p-4">
      <View className="bg-pond-surface rounded-2xl border border-pond-border p-5">
        <Text className="text-pond-text font-body mb-3">{message}</Text>
        <Button variant="outline" isDisabled={busy} onPress={onRetry} className="self-start">
          <ButtonText className="text-pond-accent">{busy ? 'Trying again…' : 'Try again'}</ButtonText>
        </Button>
      </View>
    </View>
  );
}
