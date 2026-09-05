import React, { useEffect, useRef } from 'react';
import { Text, Animated, Pressable } from 'react-native';
import { usePondTheme } from '../lib/theme/PondThemeContext';
export type ToastType = 'success' | 'error' | 'info' | 'warning';
interface ToastProps { id: string; message: string; type: ToastType; duration?: number; onDismiss: (id: string) => void }
export const Toast: React.FC<ToastProps> = ({ id, message, type, duration = 4000, onDismiss }) => {
  const { palette: p, motionScale } = usePondTheme();
  const opacity = useRef(new Animated.Value(0)).current;
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;
  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, duration: motionScale ? 180 : 0, useNativeDriver: true }).start();
    const timer = setTimeout(() => dismiss.current(id), duration);
    return () => { clearTimeout(timer); opacity.stopAnimation(); };
  }, [id, duration, motionScale]);
  const icon = { success: '✓', error: '!', warning: '!', info: 'i' }[type];
  return <Animated.View style={{ opacity, marginBottom: 8, maxWidth: 400, width: '100%' }} accessibilityLiveRegion="polite">
    <Pressable accessibilityRole="button" accessibilityLabel={message + '. Dismiss notification'} onPress={() => onDismiss(id)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 20,
        backgroundColor: p.surface, borderWidth: 1, borderColor: type === 'error' ? p.danger : p.border,
        shadowColor: p.shadow, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.12, shadowRadius: 16, elevation: 6 }}>
      <Text style={{ color: type === 'error' ? p.danger : p.accent, fontSize: 20, fontWeight: '700' }}>{icon}</Text>
      <Text style={{ color: p.text, flex: 1, fontSize: 14, lineHeight: 21 }}>{message}</Text>
      <Text style={{ color: p.subtext }}>×</Text>
    </Pressable>
  </Animated.View>;
};
