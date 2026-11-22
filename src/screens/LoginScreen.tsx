import React, { useState } from 'react';
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { ScreenProps } from '../navigation/types';
import PublicPageShell from '../components/PublicPageShell';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { useAuth } from '../lib/AuthContext';
import { useToast } from '../lib/ToastContext';
import { inviteReturnUrl } from '../lib/inviteReturn';

type AuthMode = 'login' | 'signup';

export default function LoginScreen({ navigation, route }: ScreenProps<'Login'>) {
  const params = route.params;
  const invite = params && 'inviteKey' in params ? params : undefined;
  const { palette, nightBlend } = usePondTheme();
  const { signInWithEmail, signUpWithEmail, signInWithProvider, loading: authLoading } = useAuth();
  const toast = useToast();
  const [authMode, setAuthMode] = useState<AuthMode>(() => {
    if (invite) return 'signup';
    if (params && 'mode' in params) return params.mode;
    return typeof window !== 'undefined' && window.location?.pathname === '/signup' ? 'signup' : 'login';
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isEmailSubmitting, setIsEmailSubmitting] = useState(false);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);

  const isSignupMode = authMode === 'signup';
  const isBusy = authLoading || isEmailSubmitting || isGoogleSigningIn;
  const accentForeground = palette.onAccent;
  const pageTitle = isSignupMode ? 'Create your account' : 'Welcome back';

  const selectMode = (mode: AuthMode) => {
    setAuthMode(mode);
    setFormError(null);
    if (!invite && typeof window !== 'undefined' && window.history) {
      window.history.replaceState(window.history.state, '', mode === 'signup' ? '/signup' : '/login');
    }
  };

  const navigateToLanding = () => {
    if (invite) { navigation.goBack(); return; }
    navigation.navigate('Landing');

    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/');
    }
  };

  const handleEmailAuth = async () => {
    if (isBusy) return;
    setFormError(null);
    const normalizedEmail = email.trim();

    if (!normalizedEmail || !password) {
      setFormError('Enter both your email and password.');
      return;
    }

    if (isSignupMode && password !== confirmPassword) {
      setFormError('Your passwords do not match.');
      return;
    }

    setIsEmailSubmitting(true);

    try {
      if (isSignupMode) {
        const { requiresEmailConfirmation } = await signUpWithEmail(normalizedEmail, password,
          invite ? inviteReturnUrl(invite.inviteKey) : undefined);

        if (requiresEmailConfirmation) {
          setPassword('');
          setConfirmPassword('');
          selectMode('login');
          toast.showSuccess('Account created. Check your email to confirm your account.');
          setIsEmailSubmitting(false);
        }

        return;
      }

      await signInWithEmail(normalizedEmail, password);
    } catch (error) {
      console.error(`${isSignupMode ? 'Account creation' : 'Email sign in'} failed:`, error);
      const message = error instanceof Error
        ? error.message
        : isSignupMode
          ? 'Account creation failed. Please try again.'
          : 'Email sign in failed. Please try again.';
      setFormError(message);
      setIsEmailSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsGoogleSigningIn(true);

    try {
      await signInWithProvider('google', invite ? inviteReturnUrl(invite.inviteKey) : undefined);
    } catch (error) {
      console.error('Google sign in failed:', error);
      toast.showError('Google sign in failed. Please try again.');
      setIsGoogleSigningIn(false);
    }
  };

  return (
    <PublicPageShell variant="hero" title={pageTitle} onBack={navigateToLanding}>
      <View>
        {invite && <Text style={{ color: palette.text, marginBottom: 12 }}>
          {invite.inviterName} invited you to Pond. You can choose whether to connect after signing in.
        </Text>}
        <Text
          style={{
            color: palette.subtext,
            fontSize: 16,
            lineHeight: 24,
            marginBottom: 24,
          }}
        >
          {isSignupMode
            ? 'Create an account with your email and password, or continue with Google.'
            : 'Sign in with your email and password, or continue with Google.'}
        </Text>

        <View
          style={{
            flexDirection: 'row',
            backgroundColor: palette.pageSoft,
            borderWidth: 1,
            borderColor: palette.border,
            borderRadius: 999,
            padding: 4,
            marginBottom: 20,
          }}
        >
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ selected: !isSignupMode, disabled: isBusy }}
            onPress={() => selectMode('login')}
            disabled={isBusy}
            style={{
              flex: 1,
              minHeight: 42,
              borderRadius: 999,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: isSignupMode ? 'transparent' : palette.surface,
            }}
          >
            <Text
              style={{
                color: isSignupMode ? palette.subtext : palette.text,
                fontSize: 14,
                fontWeight: '700',
              }}
            >
              Log in
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ selected: isSignupMode, disabled: isBusy }}
            onPress={() => selectMode('signup')}
            disabled={isBusy}
            style={{
              flex: 1,
              minHeight: 42,
              borderRadius: 999,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: isSignupMode ? palette.surface : 'transparent',
            }}
          >
            <Text
              style={{
                color: isSignupMode ? palette.text : palette.subtext,
                fontSize: 14,
                fontWeight: '700',
              }}
            >
              Create account
            </Text>
          </TouchableOpacity>
        </View>

        {formError && <Text accessibilityRole="alert" style={{ color: palette.danger, backgroundColor: palette.dangerLight, padding: 14, borderRadius: 12, marginBottom: 16, lineHeight: 22 }}>{formError}</Text>}
        <View style={{ marginBottom: 16 }}>
          <Text
            style={{
              color: palette.textSoft,
              fontSize: 13,
              fontWeight: '600',
              marginBottom: 8,
              letterSpacing: 0.2,
            }}
          >
            Email
          </Text>
          <View
            style={{
              backgroundColor: palette.pageSoft,
              borderWidth: 1,
              borderColor: palette.border,
              borderRadius: 18,
              paddingHorizontal: 16,
              paddingVertical: 4,
            }}
          >
            <TextInput
              accessibilityLabel="Email"
              editable={!isBusy}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="you@example.com"
              placeholderTextColor={palette.subtextLight}
              style={{
                color: palette.text,
                minHeight: 48,
                fontSize: 16,
              }}
              autoComplete="email"
            />
          </View>
        </View>

        <View style={{ marginBottom: 20 }}>
          <Text
            style={{
              color: palette.textSoft,
              fontSize: 13,
              fontWeight: '600',
              marginBottom: 8,
              letterSpacing: 0.2,
            }}
          >
            Password
          </Text>
          <View
            style={{
              backgroundColor: palette.pageSoft,
              borderWidth: 1,
              borderColor: palette.border,
              borderRadius: 18,
              paddingHorizontal: 16,
              paddingVertical: 4,
            }}
          >
            <TextInput
              accessibilityLabel="Password"
              editable={!isBusy}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Enter your password"
              placeholderTextColor={palette.subtextLight}
              style={{
                color: palette.text,
                minHeight: 48,
                fontSize: 16,
              }}
              autoComplete={isSignupMode ? 'new-password' : 'current-password'}
              onSubmitEditing={() => {
                if (!isSignupMode) {
                  void handleEmailAuth();
                }
              }}
            />
          </View>
        </View>

        {isSignupMode ? (
          <View style={{ marginBottom: 20 }}>
            <Text
              style={{
                color: palette.textSoft,
                fontSize: 13,
                fontWeight: '600',
                marginBottom: 8,
                letterSpacing: 0.2,
              }}
            >
              Confirm password
            </Text>
            <View
              style={{
                backgroundColor: palette.pageSoft,
                borderWidth: 1,
                borderColor: palette.border,
                borderRadius: 18,
                paddingHorizontal: 16,
                paddingVertical: 4,
              }}
            >
              <TextInput
                accessibilityLabel="Confirm password"
                editable={!isBusy}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                placeholder="Re-enter your password"
                placeholderTextColor={palette.subtextLight}
                style={{
                  color: palette.text,
                  minHeight: 48,
                  fontSize: 16,
                }}
                autoComplete="new-password"
                onSubmitEditing={() => {
                  void handleEmailAuth();
                }}
              />
            </View>
          </View>
        ) : null}

        <TouchableOpacity
          onPress={() => {
            void handleEmailAuth();
          }}
          disabled={isBusy}
          style={{
            backgroundColor: palette.action,
            borderRadius: 999,
            minHeight: 54,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 18,
            opacity: isBusy ? 0.7 : 1,
          }}
        >
          {isEmailSubmitting ? (
            <ActivityIndicator color={accentForeground} />
          ) : (
            <Text
              style={{
                color: accentForeground,
                fontSize: 16,
                fontWeight: '700',
              }}
            >
              {isSignupMode ? 'Create account with email' : 'Log in with email'}
            </Text>
          )}
        </TouchableOpacity>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            marginVertical: 20,
            gap: 12,
          }}
        >
          <View style={{ flex: 1, height: 1, backgroundColor: palette.border }} />
          <Text
            style={{
              color: palette.subtext,
              fontSize: 13,
              fontWeight: '600',
              letterSpacing: 0.3,
            }}
          >
            OR
          </Text>
          <View style={{ flex: 1, height: 1, backgroundColor: palette.border }} />
        </View>

        <TouchableOpacity
          onPress={() => {
            void handleGoogleSignIn();
          }}
          disabled={isBusy}
          style={{
            backgroundColor: palette.surface,
            borderWidth: 1,
            borderColor: palette.border,
            borderRadius: 999,
            minHeight: 54,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 18,
            opacity: isBusy ? 0.7 : 1,
          }}
        >
          {isGoogleSigningIn ? (
            <ActivityIndicator color={palette.textSoft} />
          ) : (
            <Text
              style={{
                color: palette.text,
                fontSize: 16,
                fontWeight: '700',
              }}
            >
              Continue with Google
            </Text>
          )}
        </TouchableOpacity>

        <Text
          style={{
            color: palette.subtext,
            fontSize: 13,
            lineHeight: 20,
            marginTop: 20,
          }}
        >
          By continuing, you agree to Pond's terms and privacy policy.
        </Text>

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 12,
            marginTop: 14,
          }}
        >
          <TouchableOpacity onPress={() => navigation.navigate('TermsOfUse')}>
            <Text
              style={{
                color: palette.accent,
                fontSize: 14,
                fontWeight: '700',
              }}
            >
              Terms of Use
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => navigation.navigate('PrivacyPolicy')}>
            <Text
              style={{
                color: palette.accent,
                fontSize: 14,
                fontWeight: '700',
              }}
            >
              Privacy Policy
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </PublicPageShell>
  );
}
