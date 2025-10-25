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
  const [displayName, setDisplayName] = useState('');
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
      if (!displayName) {
        setError('Please enter a display name');
        return;
      }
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
        await signUp(email, password, displayName);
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
      className="flex-1 bg-slate-900"
    >
      <View className="flex-1 items-center justify-center p-6">
        <View className="border border-slate-600 bg-slate-800 p-8 w-full max-w-md">
          <View className="mb-8">
            <Text className="text-3xl font-bold text-slate-100 mb-2 text-center">
              Welcome to Pond 🌊
            </Text>
            <Text className="text-slate-300 text-center text-base">
              {isSignUp ? 'Create your account' : 'Sign in to continue'}
            </Text>
          </View>

          {error ? (
            <View className="mb-4 border border-red-500 bg-red-950 p-3">
              <Text className="text-red-300 text-sm text-center">{error}</Text>
            </View>
          ) : null}

          {success ? (
            <View className="mb-4 border border-green-500 bg-green-950 p-3">
              <Text className="text-green-300 text-sm text-center">{success}</Text>
            </View>
          ) : null}

          {isSignUp && (
            <View className="mb-4">
              <Text className="text-slate-200 font-medium mb-2">Display Name</Text>
              <TextInput
                className="border border-slate-600 bg-slate-900 px-3 py-2 text-base text-slate-200"
                placeholder="Your Name"
                placeholderTextColor="#94a3b8"
                value={displayName}
                onChangeText={setDisplayName}
                editable={!loading}
              />
            </View>
          )}

          <View className="mb-4">
            <Text className="text-slate-200 font-medium mb-2">Email</Text>
            <TextInput
              className="border border-slate-600 bg-slate-900 px-3 py-2 text-base text-slate-200"
              placeholder="your@email.com"
              placeholderTextColor="#94a3b8"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              editable={!loading}
            />
          </View>

          <View className={isSignUp ? "mb-4" : "mb-6"}>
            <Text className="text-slate-200 font-medium mb-2">Password</Text>
            <TextInput
              className="border border-slate-600 bg-slate-900 px-3 py-2 text-base text-slate-200"
              placeholder="••••••••"
              placeholderTextColor="#94a3b8"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              editable={!loading}
            />
          </View>

          {isSignUp && (
            <View className="mb-6">
              <Text className="text-slate-200 font-medium mb-2">Confirm Password</Text>
              <TextInput
                className="border border-slate-600 bg-slate-900 px-3 py-2 text-base text-slate-200"
                placeholder="••••••••"
                placeholderTextColor="#94a3b8"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                editable={!loading}
              />
            </View>
          )}

          <TouchableOpacity
            className={`py-3 mb-4 ${loading ? 'bg-slate-700 border border-slate-600' : 'bg-teal-600 border border-teal-600'}`}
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
            <Text className="text-teal-400 text-center text-sm underline">
              {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
