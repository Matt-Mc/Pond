import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useAuth } from '../lib/AuthContext';

// Custom alert function that works on all platforms
function showAlert(title: string, message: string) {
  if (Platform.OS === 'web') {
    // On web, use native alert
    window.alert(`${title}\n\n${message}`);
  } else {
    // On native platforms, use React Native Alert
    Alert.alert(title, message);
  }
}

function getErrorMessage(error: any): string {
  const message = error?.message || '';

  // Handle common Supabase auth errors
  if (message.includes('Password should be at least')) {
    return 'Password is too weak. Please use at least 6 characters.';
  }
  if (message.includes('Invalid login credentials')) {
    return 'Invalid email or password. Please try again.';
  }
  if (message.includes('Email not confirmed')) {
    return 'Please verify your email address before signing in.';
  }
  if (message.includes('User already registered')) {
    return 'An account with this email already exists.';
  }
  if (message.includes('Invalid email')) {
    return 'Please enter a valid email address.';
  }
  if (message.includes('too many requests')) {
    return 'Too many attempts. Please try again later.';
  }

  // Return original message if no specific handling
  return message || 'Authentication failed. Please try again.';
}

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const { signIn, signUp } = useAuth();

  const handleAuth = async () => {
    // Clear previous messages
    setError('');
    setSuccess('');

    if (!email || !password) {
      setError('Please fill in all fields');
      return;
    }

    if (isSignUp) {
      if (!confirmPassword) {
        setError('Please confirm your password');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match');
        return;
      }
    }

    setLoading(true);
    try {
      if (isSignUp) {
        await signUp(email, password);
        setError('');
        setSuccess('Account created! Please check your email to verify your account.');
      } else {
        await signIn(email, password);
        setError('');
      }
    } catch (error: any) {
      console.log('Caught error in SignInScreen:', error);
      console.log('Error type:', typeof error);
      console.log('Error message:', error?.message);
      console.log('Full error object:', JSON.stringify(error, null, 2));
      const errorMessage = getErrorMessage(error);
      console.log('Formatted error message:', errorMessage);
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-gradient-to-br from-blue-400 to-purple-500"
    >
      <View className="flex-1 items-center justify-center p-6">
        <View className="bg-white rounded-3xl p-8 shadow-2xl w-full max-w-md">
          <View className="mb-8">
            <Text className="text-4xl font-bold text-purple-600 mb-2 text-center">
              Welcome to Pond 🌊
            </Text>
            <Text className="text-gray-600 text-center text-base">
              {isSignUp ? 'Create your account' : 'Sign in to continue'}
            </Text>
          </View>

          {error ? (
            <View className="mb-4 bg-red-50 border border-red-200 rounded-xl p-3">
              <Text className="text-red-600 text-sm text-center">{error}</Text>
            </View>
          ) : null}

          {success ? (
            <View className="mb-4 bg-green-50 border border-green-200 rounded-xl p-3">
              <Text className="text-green-600 text-sm text-center">{success}</Text>
            </View>
          ) : null}

          <View className="mb-4">
            <Text className="text-gray-700 font-medium mb-2">Email</Text>
            <TextInput
              className="bg-gray-100 rounded-xl px-4 py-3 text-base"
              placeholder="your@email.com"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              editable={!loading}
            />
          </View>

          <View className={isSignUp ? "mb-4" : "mb-6"}>
            <Text className="text-gray-700 font-medium mb-2">Password</Text>
            <TextInput
              className="bg-gray-100 rounded-xl px-4 py-3 text-base"
              placeholder="••••••••"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              editable={!loading}
            />
          </View>

          {isSignUp && (
            <View className="mb-6">
              <Text className="text-gray-700 font-medium mb-2">Confirm Password</Text>
              <TextInput
                className="bg-gray-100 rounded-xl px-4 py-3 text-base"
                placeholder="••••••••"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                editable={!loading}
              />
            </View>
          )}

          <TouchableOpacity
            className={`rounded-xl py-4 mb-4 ${loading ? 'bg-purple-300' : 'bg-purple-600'}`}
            onPress={handleAuth}
            disabled={loading}
          >
            <Text className="text-white text-center font-bold text-base">
              {loading ? 'Loading...' : isSignUp ? 'Sign Up' : 'Sign In'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setIsSignUp(!isSignUp)}
            disabled={loading}
          >
            <Text className="text-purple-600 text-center text-sm">
              {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
