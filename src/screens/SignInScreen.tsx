import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { SvgXml } from 'react-native-svg';

interface SignInScreenProps {
  onNavigateToResetPassword?: (email: string) => void;
  onNavigateToLanding?: () => void;
}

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

const LOGO_SVG = `
<svg width="120" height="120" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
  <circle cx="100" cy="110" r="65" fill="#4A9FCC" opacity="0.3"/>
  <ellipse cx="100" cy="110" rx="60" ry="40" fill="#5DADE2"/>
  <ellipse cx="100" cy="110" rx="45" ry="30" fill="#85C1E9" opacity="0.5"/>
  <ellipse cx="100" cy="110" rx="30" ry="20" fill="#AED6F1" opacity="0.5"/>
  <line x1="40" y1="150" x2="40" y2="80" stroke="#2E7D32" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="40" cy="70" rx="4" ry="12" fill="#6D4C41"/>
  <line x1="160" y1="150" x2="160" y2="85" stroke="#2E7D32" stroke-width="3" stroke-linecap="round"/>
  <ellipse cx="160" cy="75" rx="4" ry="12" fill="#6D4C41"/>
  <ellipse cx="75" cy="105" rx="15" ry="12" fill="#43A047"/>
  <path d="M 75 105 L 80 105 L 80 110" fill="none" stroke="#2E7D32" stroke-width="1.5"/>
  <ellipse cx="125" cy="115" rx="14" ry="11" fill="#43A047"/>
  <path d="M 125 115 L 130 115 L 130 120" fill="none" stroke="#2E7D32" stroke-width="1.5"/>
  <circle cx="125" cy="112" r="3" fill="#FFE082"/>
  <circle cx="122" cy="110" r="2.5" fill="#FFF9C4"/>
  <circle cx="128" cy="110" r="2.5" fill="#FFF9C4"/>
  <circle cx="125" cy="108" r="2.5" fill="#FFF9C4"/>
  <path d="M 25 150 Q 20 120 18 100" fill="none" stroke="#388E3C" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 28 150 Q 25 125 25 105" fill="none" stroke="#388E3C" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 32 150 Q 30 130 28 110" fill="none" stroke="#388E3C" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 175 150 Q 180 120 182 100" fill="none" stroke="#388E3C" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 172 150 Q 175 125 175 105" fill="none" stroke="#388E3C" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 168 150 Q 170 130 172 110" fill="none" stroke="#388E3C" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M 85 155 Q 87 145 88 135" fill="none" stroke="#66BB6A" stroke-width="2" stroke-linecap="round"/>
  <path d="M 90 155 Q 92 145 93 135" fill="none" stroke="#66BB6A" stroke-width="2" stroke-linecap="round"/>
  <path d="M 110 155 Q 108 145 107 135" fill="none" stroke="#66BB6A" stroke-width="2" stroke-linecap="round"/>
  <path d="M 115 155 Q 113 145 112 135" fill="none" stroke="#66BB6A" stroke-width="2" stroke-linecap="round"/>
</svg>
`;

export default function SignInScreen({ onNavigateToResetPassword, onNavigateToLanding }: SignInScreenProps = {}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showForgotPasswordPrompt, setShowForgotPasswordPrompt] = useState(false);

  // 2FA states
  const [requires2FA, setRequires2FA] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaChallengeId, setMfaChallengeId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [isVerifying2FA, setIsVerifying2FA] = useState(false);

  const { user, signIn, signUp, resetPassword } = useAuth();

  // Clear 2FA screen when user is authenticated
  useEffect(() => {
    if (user && requires2FA) {
      console.log('User authenticated after 2FA, clearing 2FA screen');
      setRequires2FA(false);
      setIsVerifying2FA(false);
      setMfaCode('');
      setMfaFactorId(null);
      setMfaChallengeId(null);
    }
  }, [user, requires2FA]);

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
        setShowForgotPasswordPrompt(false);
      } else {
        await signIn(email, password);
        setError('');
        setShowForgotPasswordPrompt(false);

        // Check if user needs 2FA
        const { data: aalData, error: aalError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

        if (aalError) {
          console.error('Error checking AAL:', aalError);
        } else if (aalData) {
          console.log('AAL data:', aalData);

          // If currentLevel is aal1 and nextLevel is aal2, user has 2FA enabled
          if (aalData.currentLevel === 'aal1' && aalData.nextLevel === 'aal2') {
            // Get the verified TOTP factor
            const { data: factors } = await supabase.auth.mfa.listFactors();
            const totpFactor = factors?.totp?.find(f => f.status === 'verified');

            if (totpFactor) {
              // Create a challenge
              const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
                factorId: totpFactor.id,
              });

              if (challengeError) {
                throw challengeError;
              }

              // Store challenge info and show 2FA screen
              setMfaFactorId(totpFactor.id);
              setMfaChallengeId(challengeData.id);
              setRequires2FA(true);
              setLoading(false);
              return; // Don't complete sign-in yet
            }
          }
        }
      }
    } catch (error: any) {
      console.log('Caught error in SignInScreen:', error);
      console.log('Error type:', typeof error);
      console.log('Error message:', error?.message);
      console.log('Full error object:', JSON.stringify(error, null, 2));
      const errorMessage = getErrorMessage(error);
      console.log('Formatted error message:', errorMessage);
      setError(errorMessage);

      // Show forgot password prompt on invalid credentials
      if (!isSignUp && error?.message?.includes('Invalid login credentials')) {
        setShowForgotPasswordPrompt(true);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2FA = async () => {
    if (!mfaCode || mfaCode.length !== 6) {
      setError('Please enter a 6-digit code from your authenticator app');
      return;
    }

    if (!mfaFactorId || !mfaChallengeId) {
      setError('2FA session expired. Please sign in again.');
      setRequires2FA(false);
      return;
    }

    setIsVerifying2FA(true);
    setError('');

    try {
      const { data, error } = await supabase.auth.mfa.verify({
        factorId: mfaFactorId,
        challengeId: mfaChallengeId,
        code: mfaCode,
      });

      if (error) {
        throw error;
      }

      console.log('2FA verify result:', data);

      // 2FA verified successfully!
      // Double-check that session upgraded to aal2
      const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      console.log('AAL after verify:', aalData);

      if (aalData?.currentLevel === 'aal2') {
        // Session successfully upgraded!
        // Get the current session
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
        console.log('Session after aal2:', sessionData);

        if (sessionData?.session && !sessionError) {
          // Manually set the session to trigger onAuthStateChange
          await supabase.auth.setSession({
            access_token: sessionData.session.access_token,
            refresh_token: sessionData.session.refresh_token,
          });
          console.log('Session manually set, should trigger onAuthStateChange');
        }
      } else {
        console.error('Session did not upgrade to aal2:', aalData);
        throw new Error('2FA verification succeeded but session did not upgrade');
      }

      // Keep loading state active until AuthContext navigates us away
    } catch (error: any) {
      console.error('2FA verification error:', error);
      setError('Invalid code. Please try again.');
      setMfaCode('');
      setIsVerifying2FA(false);
    }
  };

  const handleCancel2FA = async () => {
    // Sign out the user and reset state
    await supabase.auth.signOut();
    setRequires2FA(false);
    setMfaFactorId(null);
    setMfaChallengeId(null);
    setMfaCode('');
    setError('');
  };

  const handleForgotPassword = async () => {
    // Clear previous messages
    setError('');
    setSuccess('');

    if (!email) {
      setError('Please enter your email address');
      return;
    }

    setLoading(true);
    try {
      await resetPassword(email);
      setError('');
      setSuccess('Password reset email sent! Please check your inbox for instructions.');
      // Reset to sign in mode after a delay
      setTimeout(() => {
        setIsForgotPassword(false);
        setSuccess('');
      }, 3000);
    } catch (error: any) {
      console.log('Caught error in handleForgotPassword:', error);
      const errorMessage = getErrorMessage(error);
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (mode: 'signin' | 'signup' | 'forgot') => {
    setError('');
    setSuccess('');
    setShowForgotPasswordPrompt(false);
    if (mode === 'signin') {
      setIsSignUp(false);
      setIsForgotPassword(false);
    } else if (mode === 'signup') {
      setIsSignUp(true);
      setIsForgotPassword(false);
    } else if (mode === 'forgot') {
      setIsSignUp(false);
      setIsForgotPassword(true);
    }
  };

  const handleNavigateToResetPassword = () => {
    if (onNavigateToResetPassword) {
      onNavigateToResetPassword(email);
    } else {
      // Fallback to in-screen mode if no navigation handler
      switchMode('forgot');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-slate-900"
    >
      {/* Back button */}
      {onNavigateToLanding && (
        <View className="bg-slate-800 border-b border-slate-700 py-3 px-4">
          <TouchableOpacity onPress={onNavigateToLanding} className="flex-row items-center">
            <Text className="text-teal-400 text-lg mr-2">←</Text>
            <Text className="text-teal-400 text-base">Back to Home</Text>
          </TouchableOpacity>
        </View>
      )}

      <View className="flex-1 items-center justify-center p-6">
        <View className="border border-slate-600 bg-slate-800 p-8 w-full max-w-md">
          <View className="mb-8 items-center">
            <SvgXml xml={LOGO_SVG} width={120} height={120} />
            <Text className="text-3xl font-bold text-slate-100 mb-2 text-center mt-4">
              Welcome to pond.
            </Text>
            <Text className="text-slate-300 text-center text-base">
              {requires2FA ? 'Two-Factor Authentication' : isForgotPassword ? 'Reset your password' : isSignUp ? 'Create your account' : 'Sign in to continue'}
            </Text>
          </View>

          {error ? (
            <View className="mb-4 border border-red-500 bg-red-950 p-3">
              <Text className="text-red-300 text-sm text-center">{error}</Text>
              {showForgotPasswordPrompt && (
                <TouchableOpacity
                  onPress={handleNavigateToResetPassword}
                  className="mt-3 border-t border-red-800 pt-3"
                >
                  <Text className="text-teal-400 text-center text-sm font-semibold">
                    Forgot your password? Reset it here →
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ) : null}

          {success ? (
            <View className="mb-4 border border-green-500 bg-green-950 p-3">
              <Text className="text-green-300 text-sm text-center">{success}</Text>
            </View>
          ) : null}

          {requires2FA ? (
            // 2FA Verification Form
            <>
              <View className="mb-4 bg-slate-900 border border-slate-600 p-4 rounded">
                <Text className="text-slate-200 text-sm text-center mb-2">
                  Enter the 6-digit code from your authenticator app
                </Text>
                <Text className="text-slate-400 text-xs text-center">
                  (Google Authenticator, Authy, 1Password, etc.)
                </Text>
              </View>

              <View className="mb-6">
                <Text className="text-slate-200 font-medium mb-2">Authentication Code</Text>
                <TextInput
                  className="border border-slate-600 bg-slate-900 px-3 py-2 text-base text-slate-200 text-center font-mono"
                  placeholder="000000"
                  placeholderTextColor="#94a3b8"
                  value={mfaCode}
                  onChangeText={setMfaCode}
                  keyboardType="number-pad"
                  maxLength={6}
                  editable={!isVerifying2FA}
                  autoFocus
                />
              </View>

              <TouchableOpacity
                className={`py-3 mb-4 ${
                  isVerifying2FA || mfaCode.length !== 6
                    ? 'bg-slate-700 border border-slate-600'
                    : 'bg-teal-600 border border-teal-600'
                }`}
                onPress={handleVerify2FA}
                disabled={isVerifying2FA || mfaCode.length !== 6}
              >
                {isVerifying2FA ? (
                  <View className="flex-row items-center justify-center">
                    <ActivityIndicator size="small" color="#ffffff" />
                    <Text className="text-white text-center font-bold text-base ml-2">Verifying...</Text>
                  </View>
                ) : (
                  <Text className="text-white text-center font-bold text-base">Verify Code</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity onPress={handleCancel2FA} disabled={isVerifying2FA}>
                <Text className="text-red-400 text-center text-sm underline">Cancel and Sign Out</Text>
              </TouchableOpacity>
            </>
          ) : isForgotPassword ? (
            // Forgot Password Form
            <>
              <View className="mb-6">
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
                <Text className="text-slate-400 text-xs mt-2">
                  Enter your email address and we'll send you a link to reset your password.
                </Text>
              </View>

              <TouchableOpacity
                className={`py-3 mb-4 ${loading ? 'bg-slate-700 border border-slate-600' : 'bg-teal-600 border border-teal-600'}`}
                onPress={handleForgotPassword}
                disabled={loading}
              >
                <Text className="text-white text-center font-bold text-base">
                  {loading ? 'Sending...' : 'Send Reset Link'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => switchMode('signin')}
                disabled={loading}
              >
                <Text className="text-teal-400 text-center text-sm underline">
                  Back to Sign In
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            // Sign In / Sign Up Form
            <>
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

              <View className="mb-2">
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

              {!isSignUp && (
                <TouchableOpacity
                  onPress={handleNavigateToResetPassword}
                  disabled={loading}
                  className="mb-6"
                >
                  <Text className="text-teal-400 text-right text-sm">
                    Forgot Password?
                  </Text>
                </TouchableOpacity>
              )}

              {isSignUp && (
                <View className="mb-6 mt-4">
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
                onPress={() => switchMode(isSignUp ? 'signin' : 'signup')}
                disabled={loading}
              >
                <Text className="text-teal-400 text-center text-sm underline">
                  {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
