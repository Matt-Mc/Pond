import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Button, ButtonText } from '../../components/ui/button';
import { usePondTheme } from '../lib/theme/PondThemeContext';

export function CatchupPreviewEntry({ canResume, disabled, onResume, onStart }: {
  canResume: boolean;
  disabled: boolean;
  onResume: () => void;
  onStart: () => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {canResume && (
        <Button variant="outline" isDisabled={disabled} onPress={onResume}>
          <ButtonText>Resume where you stopped</ButtonText>
        </Button>
      )}
      <Button variant="outline" isDisabled={disabled} onPress={onStart}>
        <ButtonText>{canResume ? 'See new moments' : 'Try catch-up preview'}</ButtonText>
      </Button>
    </View>
  );
}

export function CatchupPreviewControls({
  loading, failed, hasMore, canMark, empty, saving, storageError, markDisabled, onNext, onRetry, onPause, onMark,
}: {
  loading: boolean;
  failed: boolean;
  hasMore: boolean;
  canMark: boolean;
  empty: boolean;
  saving: boolean;
  storageError: boolean;
  markDisabled: boolean;
  onNext: () => void;
  onRetry: () => void;
  onPause: () => void;
  onMark: () => void;
}) {
  const { palette } = usePondTheme();
  return (
    <View className="items-center gap-3 py-8">
      {loading && <ActivityIndicator accessibilityLabel="Loading catch-up moments" color={palette.accent} />}
      {failed && (
        <View accessibilityRole="alert" className="items-center gap-2">
          <Text className="text-pond-text-soft">Moments couldn’t load. Your place is saved.</Text>
          <Button variant="outline" onPress={onRetry}><ButtonText>Try again</ButtonText></Button>
        </View>
      )}
      {storageError && (
        <Text accessibilityRole="alert" className="text-center text-pond-text-soft">
          Your place couldn’t be saved on this device.
        </Text>
      )}
      {!loading && !failed && (
        <>
          {hasMore && <Button onPress={onNext}><ButtonText>Read the next 10</ButtonText></Button>}
          {!hasMore && (
            <Text className="text-center text-pond-text font-heading font-semibold">
              {empty ? 'There are no new moments here.' : 'You’ve reached the end of these moments.'}
            </Text>
          )}
          {canMark && (
            <Button isDisabled={markDisabled || saving} onPress={onMark}><ButtonText>
              {saving ? 'Saving your place…' : 'Mark caught up'}
            </ButtonText></Button>
          )}
        </>
      )}
      {!loading && <Button variant="outline" isDisabled={saving} onPress={onPause}>
        <ButtonText>{empty && !canMark ? 'Back to feed' : 'Pause here'}</ButtonText>
      </Button>}
    </View>
  );
}
