import React, { createContext, useContext, useState } from 'react';
import {
  Modal as RNModal, Platform, Pressable as RNPressable, Switch as RNSwitch,
  Text, TextInput, TouchableOpacity, View,
  type PressableProps, type TextInputProps, type TextProps, type ViewProps,
} from 'react-native';

type ButtonVariant = 'solid' | 'outline' | 'link';
type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
const ButtonCtx = createContext<{ variant: ButtonVariant; size: ButtonSize }>({ variant: 'solid', size: 'md' });
const InputCtx = createContext<{ onFocusChange?: (v: boolean) => void }>({});
const ModalCtx = createContext<{ onClose?: () => void }>({});

const BTN_SIZE: Record<ButtonSize, string> = {
  xs: 'px-3.5 h-8', sm: 'px-4 h-9', md: 'px-5 h-10', lg: 'px-6 h-11', xl: 'px-7 h-12',
};
const BTN_TEXT_SIZE: Record<ButtonSize, string> = {
  xs: 'text-xs', sm: 'text-sm', md: 'text-base', lg: 'text-lg', xl: 'text-xl',
};

export function Button({
  variant = 'solid', size = 'md', isDisabled, disabled, className = '', children, ...props
}: PressableProps & { variant?: ButtonVariant; size?: ButtonSize; action?: string; isDisabled?: boolean; className?: string }) {
  const off = Boolean(isDisabled ?? disabled);
  const base = variant === 'link'
    ? 'bg-transparent px-0'
    : variant === 'outline'
      ? `bg-transparent border border-pond-border rounded ${BTN_SIZE[size]}`
      : `bg-pond-action rounded ${BTN_SIZE[size]}`;
  return (
    <ButtonCtx.Provider value={{ variant, size }}>
      <RNPressable
        accessibilityRole="button"
        disabled={off}
        className={`flex-row items-center justify-center gap-2 ${base} ${off ? 'opacity-40' : ''} ${className}`}
        {...props}
      >
        {children}
      </RNPressable>
    </ButtonCtx.Provider>
  );
}

export function ButtonText({ className = '', ...props }: TextProps & { className?: string }) {
  const { variant, size } = useContext(ButtonCtx);
  const tone = variant === 'solid' ? 'text-pond-on-accent' : 'text-pond-text';
  return <Text className={`font-semibold ${BTN_TEXT_SIZE[size]} ${tone} ${className}`} {...props} />;
}

export function Input({
  className = '', variant = 'outline', size = 'md', children, ...props
}: ViewProps & { variant?: 'outline' | 'rounded' | 'underlined'; size?: 'sm' | 'md' | 'lg' | 'xl'; className?: string }) {
  const [focused, setFocused] = useState(false);
  const h = size === 'sm' ? 'h-9' : size === 'lg' ? 'h-11' : size === 'xl' ? 'h-12' : 'h-10';
  const shape = variant === 'rounded' ? 'rounded-full border' : variant === 'underlined' ? 'border-b' : 'rounded border';
  return (
    <InputCtx.Provider value={{ onFocusChange: setFocused }}>
      <View
        {...({ dataSet: { focus: focused ? 'true' : 'false' } } as any)}
        className={`flex-row items-center overflow-hidden border-pond-border ${h} ${shape} ${focused ? 'border-pond-focus' : ''} ${className}`}
        {...props}
      >
        {children}
      </View>
    </InputCtx.Provider>
  );
}

export function HeaderSearchInput({
  className = '', variant = 'outline', ...props
}: React.ComponentProps<typeof Input> & { variant?: 'outline' | 'rounded' }) {
  const edge = Platform.OS === 'web' ? 'pond-header-search' : '';
  const input = <Input {...props} variant={variant} className={`bg-pond-surface-muted ${edge} ${className}`} />;
  if (Platform.OS === 'web') return input;
  return (
    <View className="relative">
      <View pointerEvents="none" className={`absolute -inset-px border border-pond-on-header ${variant === 'rounded' ? 'rounded-full' : 'rounded'}`} />
      {input}
    </View>
  );
}

export function InputField({ className = '', onFocus, onBlur, ...props }: TextInputProps & { className?: string }) {
  const { onFocusChange } = useContext(InputCtx);
  return (
    <TextInput
      className={`flex-1 text-pond-text text-base py-0 px-3 h-full ${className}`}
      onFocus={(e) => { onFocusChange?.(true); onFocus?.(e); }}
      onBlur={(e) => { onFocusChange?.(false); onBlur?.(e); }}
      {...props}
    />
  );
}

export function Textarea({ className = '', ...props }: ViewProps & { className?: string }) {
  return <View className={`w-full border border-pond-border rounded ${className}`} {...props} />;
}

export function TextareaInput({ className = '', ...props }: TextInputProps & { className?: string }) {
  return <TextInput multiline textAlignVertical="top" className={`p-2 text-pond-text text-base ${className}`} {...props} />;
}

export function Modal({
  isOpen, onClose, children,
}: { isOpen?: boolean; onClose?: () => void; size?: string; useRNModal?: boolean; children?: React.ReactNode }) {
  if (!isOpen) return null;
  return (
    <ModalCtx.Provider value={{ onClose }}>
      <RNModal visible transparent animationType="fade" onRequestClose={onClose}>
        <View className="flex-1 items-center justify-center p-4">{children}</View>
      </RNModal>
    </ModalCtx.Provider>
  );
}

export function ModalBackdrop({ className = '' }: { className?: string }) {
  const { onClose } = useContext(ModalCtx);
  return <RNPressable onPress={onClose} className={`absolute inset-0 bg-pond-overlay/50 ${className}`} />;
}

export function ModalContent({ className = '', ...props }: ViewProps & { className?: string }) {
  return <View className={`w-full max-w-[420px] bg-pond-surface rounded-md overflow-hidden border border-pond-border shadow-soft-md p-6 ${className}`} {...props} />;
}

export const ModalHeader = ({ className = '', ...p }: ViewProps & { className?: string }) => <View className={`flex-row justify-between items-center ${className}`} {...p} />;
export const ModalBody = ({ className = '', ...p }: ViewProps & { className?: string }) => <View className={`mt-2 mb-6 ${className}`} {...p} />;
export const ModalFooter = ({ className = '', ...p }: ViewProps & { className?: string }) => <View className={`flex-row justify-end items-center gap-2 ${className}`} {...p} />;
export const ModalCloseButton = ({ className = '', ...p }: PressableProps & { className?: string }) => <RNPressable accessibilityRole="button" className={`rounded-sm ${className}`} {...p} />;

export const FormControl = ({ className = '', ...p }: ViewProps & { className?: string }) => <View className={className} {...p} />;
export const FormControlLabel = ({ className = '', ...p }: ViewProps & { className?: string }) => <View className={`flex-row items-center mb-1 ${className}`} {...p} />;
export const FormControlLabelText = ({ className = '', ...p }: TextProps & { className?: string }) => <Text className={`font-medium text-pond-text ${className}`} {...p} />;

export const Pressable = ({ accessibilityRole = 'button', ...p }: PressableProps) => <RNPressable accessibilityRole={accessibilityRole} {...p} />;
export const Switch = RNSwitch;

export function BackHeader({ label, onBack, right }: { label: string; onBack: () => void; right?: React.ReactNode }) {
  return (
    <View className="pond-header bg-pond-header border-b border-pond-border py-3 px-4 flex-row items-center justify-between">
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} onPress={onBack} className="flex-row items-center min-h-[44px]">
        <Text aria-hidden className="text-pond-on-header text-lg mr-2">←</Text>
        <Text className="text-pond-on-header text-base">{label}</Text>
      </TouchableOpacity>
      {right}
    </View>
  );
}
