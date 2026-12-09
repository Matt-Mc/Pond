import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';
import { View, Platform } from 'react-native';
import { Toast, ToastType } from '../components/Toast';

type ToastItem = { id: string; message: string; type: ToastType; duration?: number };
type ToastContextType = {
  showToast: (message: string, type?: ToastType, duration?: number) => void;
  showSuccess: (message: string, duration?: number) => void;
  showError: (message: string, duration?: number) => void;
  showInfo: (message: string, duration?: number) => void;
  showWarning: (message: string, duration?: number) => void;
};

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within a ToastProvider');
  return ctx;
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, type: ToastType = 'info', duration?: number) => {
    setToasts(prev => [...prev, { id: Date.now() + Math.random().toString(36).slice(2, 9), message, type, duration }]);
  }, []);

  const dismiss = useCallback((id: string) => setToasts(prev => prev.filter(t => t.id !== id)), []);

  const value = useMemo<ToastContextType>(() => ({
    showToast,
    showSuccess: (m, d) => showToast(m, 'success', d),
    showError: (m, d) => showToast(m, 'error', d),
    showInfo: (m, d) => showToast(m, 'info', d),
    showWarning: (m, d) => showToast(m, 'warning', d),
  }), [showToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <View className={`absolute ${Platform.OS === 'web' ? 'top-4' : 'top-12'} right-4 left-4 items-end z-50`} pointerEvents="box-none">
        {toasts.map(t => <Toast key={t.id} {...t} onDismiss={dismiss} />)}
      </View>
    </ToastContext.Provider>
  );
};
