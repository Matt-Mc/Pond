import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useAuth } from '../lib/AuthContext';
import { ScreenProps } from '../navigation/types';

export default function ResetPasswordScreen({ navigation, route }: ScreenProps<'ResetPassword'>) {
  const initialEmail = route.params?.email ?? '';
  const [email, setEmail] = useState(initialEmail);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const { resetPassword } = useAuth();

  const handleResetPassword = async () => {
    setError('');

    if (!email || email.trim().length === 0) {
      setError('Please enter your email address');
      return;
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError('Please enter a valid email address');
      return;
    }

    setLoading(true);
    try {
      await resetPassword(email);
      setError('');
      setSuccess(true);
    } catch (error: any) {
      console.error('Password reset error:', error);
      const errorMessage = error?.message || 'Failed to send reset email. Please try again.';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-pond-page"
    >
      <View className="flex-1 items-center justify-center p-6">
        <View className="border border-pond-sand/50 bg-pond-surface p-8 w-full max-w-md rounded-3xl shadow-soft-xs">
          {!success ? (
            <>
              <View className="mb-8">
                <Text className="text-3xl font-heading font-bold text-pond-text mb-2 text-center">
                  Reset Password
                </Text>
                <Text className="text-pond-subtext text-center text-base">
                  Enter your email and we'll send you a link to reset your password
                </Text>
              </View>

              {error ? (
                <View className="mb-4 border border-red-200 bg-red-50 p-3 rounded-xl">
                  <Text className="text-red-600 text-sm text-center">{error}</Text>
                </View>
              ) : null}

              <View className="mb-6">
                <Text className="text-pond-text font-medium mb-2">Email Address</Text>
                <TextInput
                  className="border border-pond-sand/30 bg-pond-page px-4 py-3 text-base text-pond-text rounded-xl"
                  placeholder="your@email.com"
                  placeholderTextColor="#9CA3AF"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  editable={!loading}
                  autoFocus={!initialEmail}
                />
              </View>

              <TouchableOpacity
                className={`py-3 mb-4 rounded-full ${loading ? 'bg-pond-sand' : 'bg-pond-accent border border-pond-accent'}`}
                onPress={handleResetPassword}
                disabled={loading}
              >
                <Text className="text-white text-center font-bold text-base">
                  {loading ? 'Sending...' : 'Send Reset Link'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => navigation.goBack()}
                disabled={loading}
              >
                <Text className="text-pond-accent text-center text-sm font-semibold">
                  Back to Sign In
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <View className="mb-8">
                <Text className="text-3xl font-heading font-bold text-pond-accent mb-4 text-center">
                  ✓ Check Your Email
                </Text>
                <Text className="text-pond-subtext text-center text-base mb-4">
                  We've sent a password reset link to:
                </Text>
                <Text className="text-pond-text text-center text-base font-semibold mb-6">
                  {email}
                </Text>
                <Text className="text-pond-subtext text-center text-sm">
                  Click the link in the email to reset your password. If you don't see the email, check your spam folder.
                </Text>
              </View>

              <TouchableOpacity
                className="bg-pond-accent border border-pond-accent py-3 mb-4 rounded-full"
                onPress={() => navigation.goBack()}
              >
                <Text className="text-white text-center font-bold text-base">
                  Back to Sign In
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setSuccess(false);
                  setEmail('');
                }}
              >
                <Text className="text-pond-subtext text-center text-sm">
                  Didn't receive the email? Try again
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
