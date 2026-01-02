import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator, Image, ScrollView } from 'react-native';
import { useAuth } from '../lib/AuthContext';
import { supabase } from '../lib/supabase';
import { LOGO_IMAGE, FROG_IMAGE } from '../constants/assets';
import { withTimeout } from '../lib/sessionTimeout';
import { validateInviteCode, recordReferral } from '../lib/invites';
import LoadingFrog from '../components/LoadingFrog';
import LoadingScreen from '../components/LoadingScreen';
import { ScreenProps } from '../navigation/types';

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



export default function SignInScreen({ navigation, route }: ScreenProps<'SignIn'>) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Refs for text inputs
  const passwordRef = useRef<TextInput>(null);
  const confirmPasswordRef = useRef<TextInput>(null);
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

  // Invite code states
  const initialInviteCode = route.params?.inviteCode;
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [validatedInviteCode, setValidatedInviteCode] = useState<any>(null);
  const [inviteCodeError, setInviteCodeError] = useState('');

  const { user, signIn, signInWithGoogle, signUp, resetPassword } = useAuth();

  // Clear 2FA screen when user is authenticated
  useEffect(() => {
    if (user && requires2FA) {
      setRequires2FA(false);
      setIsVerifying2FA(false);
      setMfaCode('');
      setMfaFactorId(null);
      setMfaChallengeId(null);
    }
  }, [user, requires2FA]);

  // Handle invite code from URL
  useEffect(() => {
    if (initialInviteCode) {
      console.log('Pre-filling invite code from URL:', initialInviteCode);
      setInviteCodeInput(initialInviteCode);
      setIsSignUp(true); // Auto-switch to signup mode
      // Validate the code immediately
      validateInviteCodeAsync(initialInviteCode);
    }
  }, [initialInviteCode]);

  // Validate invite code
  const validateInviteCodeAsync = async (code: string) => {
    if (!code || code.trim().length === 0) {
      setValidatedInviteCode(null);
      setInviteCodeError('');
      return;
    }

    const result = await validateInviteCode(code);
    if (result.valid && result.inviteCode) {
      setValidatedInviteCode(result.inviteCode);
      setInviteCodeError('');
      console.log('Invite code validated successfully');
    } else {
      setValidatedInviteCode(null);
      setInviteCodeError(result.error || 'Invalid invite code');
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle();
      // OAuth redirect will happen automatically
      // The user will be redirected back to the app, and AuthContext will handle the session
    } catch (error: any) {
      const errorMessage = getErrorMessage(error);
      setError(errorMessage);
      setLoading(false);
    }
  };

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
        // Validate invite code if provided (optional but warn if invalid)
        if (inviteCodeInput && inviteCodeInput.trim().length > 0 && !validatedInviteCode) {
          // Re-validate to be sure
          const validation = await validateInviteCode(inviteCodeInput);
          if (!validation.valid) {
            setError(validation.error || 'Invalid invite code. You can still sign up, but the invite code will not be recorded.');
            // Don't return - allow signup to continue
          }
        }

        // Sign up and get the user data
        const signUpData = await signUp(email, password, displayName);

        // If invite code was provided and valid, record the referral
        if (validatedInviteCode && signUpData?.user) {
          try {
            console.log('Recording referral for invite code:', validatedInviteCode.code, 'User ID:', signUpData.user.id);
            const success = await recordReferral(
              validatedInviteCode.id,
              validatedInviteCode.user_id,
              signUpData.user.id
            );

            if (success) {
              console.log('Referral recorded successfully');
            } else {
              console.error('Failed to record referral - check database logs');
            }
          } catch (refError) {
            console.error('Error recording referral:', refError);
            // Don't fail signup if referral recording fails
          }
        }

        setError('');
        setSuccess('Account created! Please check your email to verify your account.');
        setShowForgotPasswordPrompt(false);
      } else {
        // Sign in first
        await signIn(email, password);
        setError('');
        setShowForgotPasswordPrompt(false);

        // Wait a moment for the session to establish
        await new Promise(resolve => setTimeout(resolve, 500));

        // Only check 2FA if sign-in succeeded
        const { data: { session } } = await supabase.auth.getSession();

        if (session) {
          // Check if user needs 2FA with timeout protection
          const { data: aalData, error: aalError } = await withTimeout(
            supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
            5000, // 5-second timeout to match AuthContext
            'AAL check timed out during sign-in'
          );

          if (!aalError && aalData?.currentLevel === 'aal1' && aalData?.nextLevel === 'aal2') {
            // User has 2FA enabled
            console.log('2FA required, creating challenge');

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
          } else if (aalError) {
            // AAL check error or timeout
            console.error('AAL check error in SignInScreen:', aalError);
            // Let AuthContext handle it - it will show error and sign out
          }
          // If no 2FA or 2FA check failed, user should be logged in normally
          // The auth state change handler will handle the redirect
        }
      }
    } catch (error: any) {
      const errorMessage = getErrorMessage(error);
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

      // 2FA verified successfully!
      // The verify() call automatically upgrades the session and triggers onAuthStateChange
      // Just keep the loading state active - AuthContext will handle the rest
    } catch (error: any) {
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
    navigation.navigate('ResetPassword', { email });
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-pond-page"
    >
      {/* Back button */}
      <View className="bg-pond-surface border-b border-pond-sand/30 py-3 px-4">
        <TouchableOpacity onPress={() => navigation.goBack()} className="flex-row items-center">
          <Text className="text-pond-accent text-lg mr-2">←</Text>
          <Text className="text-pond-accent text-base">Back to Home</Text>
        </TouchableOpacity>
      </View>

      <LoadingScreen visible={loading} message={isSignUp ? "Creating your account..." : "Signing you in..."} />

      <View className="flex-1 items-center justify-center p-6">
        <ScrollView
          className="w-full max-w-md"
          showsVerticalScrollIndicator={true}
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
        >
          <View className="border border-pond-sand/50 bg-pond-surface p-8 w-full rounded-3xl shadow-soft-xs" style={{ position: 'relative' }}>
            {!isSignUp && (
              <Image
                source={FROG_IMAGE}
                style={{
                  width: 150,
                  height: 150,
                  position: 'absolute',
                  top: -80,
                  left: -10,
                  zIndex: 10
                }}
                resizeMode="contain"
              />
            )}
            <View className="mb-8 items-center">
              <Text className="text-3xl font-heading font-bold text-pond-text mb-2 text-center mt-4">
                Welcome to pond.
              </Text>
              <Text className="text-pond-subtext text-center text-base font-body">
                {requires2FA ? 'Two-Factor Authentication' : isForgotPassword ? 'Reset your password' : isSignUp ? 'Create your account' : 'Sign in to continue'}
              </Text>
            </View>

            {error ? (
              <View className="mb-4 border border-red-200 bg-red-50 p-4 rounded-xl">
                <Text className="text-red-600 text-sm text-center">{error}</Text>
                {showForgotPasswordPrompt && (
                  <TouchableOpacity
                    onPress={handleNavigateToResetPassword}
                    className="mt-3 border-t border-red-100 pt-3"
                  >
                    <Text className="text-pond-accent text-center text-sm font-semibold">
                      Forgot your password? Reset it here →
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : null}

            {success ? (
              <View className="mb-4 border border-green-200 bg-green-50 p-4 rounded-xl">
                <Text className="text-green-700 text-sm text-center">{success}</Text>
              </View>
            ) : null}

          {!requires2FA && !isForgotPassword && (
            <>
              {/* Google SSO Button - First Option */}
              <TouchableOpacity
                className={`py-3 mb-6 rounded-full border-2 ${loading ? 'border-pond-sand/50 bg-pond-page' : 'border-pond-sand bg-white'} shadow-soft-xs flex-row items-center justify-center`}
                onPress={handleGoogleSignIn}
                disabled={loading}
              >
                <View className="w-5 h-5 mr-2 rounded-full overflow-hidden bg-white items-center justify-center">
                  <Text className="text-base font-bold">G</Text>
                </View>
                <Text className={`text-center font-semibold text-base ${loading ? 'text-pond-subtext' : 'text-pond-text'}`}>
                  Sign {isSignUp ? 'Up' : 'In'} with Google
                </Text>
              </TouchableOpacity>

              {/* Divider */}
              <View className="flex-row items-center mb-6">
                <View className="flex-1 h-px bg-pond-sand/50" />
                <Text className="mx-4 text-pond-subtext text-sm">or continue with email</Text>
                <View className="flex-1 h-px bg-pond-sand/50" />
              </View>
            </>
          )}

          {requires2FA ? (
            // 2FA Verification Form
            <>
              <View className="mb-4 bg-pond-sand/20 border border-pond-sand/50 p-4 rounded-xl">
                <Text className="text-pond-text text-sm text-center mb-2">
                  Enter the 6-digit code from your authenticator app
                </Text>
                <Text className="text-pond-subtext text-xs text-center">
                  (Google Authenticator, Authy, 1Password, etc.)
                </Text>
              </View>

              <View className="mb-6">
                <Text className="text-pond-text font-medium mb-2">Authentication Code</Text>
                <TextInput
                  className="border border-pond-sand bg-pond-page px-4 py-3 text-base text-pond-text text-center font-mono rounded-xl"
                  placeholder="000000"
                  placeholderTextColor="#9CA3AF"
                  value={mfaCode}
                  onChangeText={setMfaCode}
                  keyboardType="number-pad"
                  maxLength={6}
                  editable={!isVerifying2FA}
                  autoFocus
                />
              </View>

              <TouchableOpacity
                className={`py-3 mb-4 rounded-full shadow-soft-xs ${isVerifying2FA || mfaCode.length !== 6
                  ? 'bg-pond-sand/50 border border-pond-sand'
                  : 'bg-pond-accent border border-pond-accent'
                  }`}
                onPress={handleVerify2FA}
                disabled={isVerifying2FA || mfaCode.length !== 6}
                style={!(isVerifying2FA || mfaCode.length !== 6) ? { backgroundColor: '#3A6B58' } : {}}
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
                <Text className="text-pond-text font-medium mb-2">Email</Text>
                <TextInput
                  className="border border-pond-sand bg-pond-page px-4 py-3 text-base text-pond-text rounded-xl"
                  placeholder="your@email.com"
                  placeholderTextColor="#9CA3AF"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  editable={!loading}
                />
                <Text className="text-pond-subtext text-xs mt-2">
                  Enter your email address and we'll send you a link to reset your password.
                </Text>
              </View>

              <TouchableOpacity
                className={`py-3 mb-4 rounded-full shadow-soft-xs ${loading ? 'bg-pond-sand/50 border border-pond-sand' : 'bg-pond-accent border border-pond-accent'}`}
                onPress={handleForgotPassword}
                disabled={loading}
                style={!loading ? { backgroundColor: '#3A6B58' } : {}}
              >
                <Text className="text-white text-center font-bold text-base">
                  {loading ? 'Sending...' : 'Send Reset Link'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => switchMode('signin')}
                disabled={loading}
              >
                <Text className="text-pond-accent text-center text-sm underline">
                  Back to Sign In
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            // Sign In / Sign Up Form
            <>
              {isSignUp && (
                <View className="mb-4">
                  <Text className="text-pond-text font-medium mb-2">Display Name</Text>
                  <TextInput
                    className="border border-pond-sand bg-pond-page px-4 py-3 text-base text-pond-text rounded-xl"
                    placeholder="Your Name"
                    placeholderTextColor="#9CA3AF"
                    value={displayName}
                    onChangeText={setDisplayName}
                    editable={!loading}
                  />
                </View>
              )}

              <View className="mb-4">
                <Text className="text-pond-text font-medium mb-2">Email</Text>
                <TextInput
                  className="border border-pond-sand bg-pond-page px-4 py-3 text-base text-pond-text rounded-xl"
                  placeholder="your@email.com"
                  placeholderTextColor="#9CA3AF"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  editable={!loading}
                  returnKeyType="next"
                  onSubmitEditing={() => passwordRef.current?.focus()}
                />
              </View>

              <View className="mb-4">
                <Text className="text-pond-text font-medium mb-2">Password</Text>
                <TextInput
                  ref={passwordRef}
                  className="border border-pond-sand bg-pond-page px-4 py-3 text-base text-pond-text rounded-xl"
                  placeholder="••••••••"
                  placeholderTextColor="#9CA3AF"
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  editable={!loading}
                  returnKeyType={isSignUp ? "next" : "go"}
                  onSubmitEditing={() => isSignUp ? confirmPasswordRef.current?.focus() : handleAuth()}
                />
              </View>

              {!isSignUp && (
                <TouchableOpacity
                  onPress={handleNavigateToResetPassword}
                  disabled={loading}
                  className="mb-6"
                >
                  <Text className="text-pond-accent text-right text-sm">
                    Forgot Password?
                  </Text>
                </TouchableOpacity>
              )}

              {isSignUp && (
                <View className="mb-6">
                  <Text className="text-pond-text font-medium mb-2">Confirm Password</Text>
                  <TextInput
                    ref={confirmPasswordRef}
                    className="border border-pond-sand bg-pond-page px-4 py-3 text-base text-pond-text rounded-xl"
                    placeholder="••••••••"
                    placeholderTextColor="#9CA3AF"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry
                    editable={!loading}
                    returnKeyType="go"
                    onSubmitEditing={handleAuth}
                  />
                </View>
              )}

              {isSignUp && (
                <View className="mb-6">
                  <View className="flex-row items-center justify-between mb-2">
                    <Text className="text-pond-text font-medium">Invite Code (Optional)</Text>
                    {validatedInviteCode && (
                      <Text className="text-green-500 text-xs">✓ Valid</Text>
                    )}
                  </View>
                  <TextInput
                    className={`border px-4 py-3 text-base text-pond-text rounded-xl ${inviteCodeError ? 'border-red-500 bg-red-50' : 'border-pond-sand bg-pond-page'
                      }`}
                    placeholder="ABCD1234"
                    placeholderTextColor="#9CA3AF"
                    value={inviteCodeInput}
                    onChangeText={(text) => {
                      setInviteCodeInput(text.toUpperCase());
                      setInviteCodeError('');
                    }}
                    onBlur={() => {
                      if (inviteCodeInput) {
                        validateInviteCodeAsync(inviteCodeInput);
                      }
                    }}
                    autoCapitalize="characters"
                    editable={!loading}
                  />
                  {inviteCodeError && (
                    <Text className="text-red-400 text-sm mt-1">{inviteCodeError}</Text>
                  )}
                  <Text className="text-pond-subtext text-xs mt-1">
                    Have an invite code? Enter it to join and be tracked by your inviter!
                  </Text>
                </View>
              )}

              <TouchableOpacity
                className={`py-3 mb-4 rounded-full shadow-soft-xs ${loading ? 'bg-pond-sand/50 border border-pond-sand' : 'bg-pond-accent border border-pond-accent'}`}
                onPress={handleAuth}
                disabled={loading}
                style={!loading ? { backgroundColor: '#3A6B58' } : {}}
              >
                <Text className="text-white text-center font-bold text-base">
                  {loading ? 'Please wait...' : isSignUp ? 'Sign Up' : 'Sign In'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => switchMode(isSignUp ? 'signin' : 'signup')}
                disabled={loading}
              >
                <Text className="text-pond-accent text-center text-sm underline">
                  {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
                </Text>
              </TouchableOpacity>
            </>
          )}
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}
