import React, { useState } from 'react';
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View, type TextInputProps } from 'react-native';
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
  const { palette } = usePondTheme();
  const { signInWithEmail, signUpWithEmail, signInWithProvider, loading: authLoading } = useAuth();
  const toast = useToast();
  const [authMode, setAuthMode] = useState<AuthMode>(() =>
    invite ? 'signup' : params && 'mode' in params ? params.mode
      : typeof window !== 'undefined' && window.location?.pathname === '/signup' ? 'signup' : 'login'
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState<'email' | 'google' | null>(null);

  const isSignup = authMode === 'signup';
  const isBusy = authLoading || busy !== null;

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
    if (typeof window !== 'undefined') window.history.replaceState({}, '', '/');
  };

  const handleEmailAuth = async () => {
    if (isBusy) return;
    setFormError(null);
    const trimmed = email.trim();
    if (!trimmed || !password) return setFormError('Enter both your email and password.');
    if (isSignup && password !== confirmPassword) return setFormError('Your passwords do not match.');
    setBusy('email');
    try {
      if (isSignup) {
        const { requiresEmailConfirmation } = await signUpWithEmail(trimmed, password, invite ? inviteReturnUrl(invite.inviteKey) : undefined);
        if (requiresEmailConfirmation) {
          setPassword(''); setConfirmPassword(''); selectMode('login');
          toast.showSuccess('Account created. Check your email to confirm your account.');
          setBusy(null);
        }
        return;
      }
      await signInWithEmail(trimmed, password);
    } catch (e) {
      console.error(`${isSignup ? 'Account creation' : 'Email sign in'} failed:`, e);
      setFormError(e instanceof Error ? e.message : isSignup ? 'Account creation failed. Please try again.' : 'Email sign in failed. Please try again.');
      setBusy(null);
    }
  };

  const handleGoogleSignIn = async () => {
    setBusy('google');
    try {
      await signInWithProvider('google', invite ? inviteReturnUrl(invite.inviteKey) : undefined);
    } catch (e) {
      console.error('Google sign in failed:', e);
      toast.showError('Google sign in failed. Please try again.');
      setBusy(null);
    }
  };

  const field = (label: string, props: TextInputProps, mb = 20) => (
    <View style={{ marginBottom: mb }}>
      <Text style={{ color: palette.textSoft, fontSize: 13, fontWeight: '600', marginBottom: 8, letterSpacing: 0.2 }}>{label}</Text>
      <View style={{ backgroundColor: palette.pageSoft, borderWidth: 1, borderColor: palette.border, borderRadius: 18, paddingHorizontal: 16, paddingVertical: 4 }}>
        <TextInput accessibilityLabel={label} editable={!isBusy} placeholderTextColor={palette.subtextLight} style={{ color: palette.text, minHeight: 48, fontSize: 16 }} {...props} />
      </View>
    </View>
  );

  return (
    <PublicPageShell variant="hero" title={isSignup ? 'Create your account' : 'Welcome back'} onBack={navigateToLanding}>
      <View>
        {invite && <Text style={{ color: palette.text, marginBottom: 12 }}>{invite.inviterName} invited you to Pond. You can choose whether to connect after signing in.</Text>}
        <Text style={{ color: palette.subtext, fontSize: 16, lineHeight: 24, marginBottom: 24 }}>
          {isSignup ? 'Create an account with your email and password, or continue with Google.' : 'Sign in with your email and password, or continue with Google.'}
        </Text>

        <View style={{ flexDirection: 'row', backgroundColor: palette.pageSoft, borderWidth: 1, borderColor: palette.border, borderRadius: 999, padding: 4, marginBottom: 20 }}>
          {([['login', 'Log in'], ['signup', 'Create account']] as const).map(([mode, label]) => {
            const active = authMode === mode;
            return (
              <TouchableOpacity
                key={mode} accessibilityRole="button" accessibilityState={{ selected: active, disabled: isBusy }}
                onPress={() => selectMode(mode)} disabled={isBusy}
                style={{ flex: 1, minHeight: 42, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: active ? palette.surface : 'transparent' }}
              >
                <Text style={{ color: active ? palette.text : palette.subtext, fontSize: 14, fontWeight: '700' }}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {formError && <Text accessibilityRole="alert" style={{ color: palette.danger, backgroundColor: palette.dangerLight, padding: 14, borderRadius: 12, marginBottom: 16, lineHeight: 22 }}>{formError}</Text>}
        {field('Email', { value: email, onChangeText: setEmail, autoCapitalize: 'none', keyboardType: 'email-address', placeholder: 'you@example.com', autoComplete: 'email' }, 16)}
        {field('Password', {
          value: password, onChangeText: setPassword, secureTextEntry: true, placeholder: 'Enter your password',
          autoComplete: isSignup ? 'new-password' : 'current-password', onSubmitEditing: () => { if (!isSignup) void handleEmailAuth(); },
        })}
        {isSignup && field('Confirm password', {
          value: confirmPassword, onChangeText: setConfirmPassword, secureTextEntry: true, placeholder: 'Re-enter your password',
          autoComplete: 'new-password', onSubmitEditing: () => void handleEmailAuth(),
        })}

        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => void handleEmailAuth()} disabled={isBusy}
          style={{ backgroundColor: palette.action, borderRadius: 999, minHeight: 54, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, opacity: isBusy ? 0.7 : 1 }}
        >
          {busy === 'email' ? <ActivityIndicator color={palette.onAccent} /> : <Text style={{ color: palette.onAccent, fontSize: 16, fontWeight: '700' }}>{isSignup ? 'Create account with email' : 'Log in with email'}</Text>}
        </TouchableOpacity>

        <View style={{ flexDirection: 'row', alignItems: 'center', marginVertical: 20, gap: 12 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: palette.border }} />
          <Text style={{ color: palette.subtext, fontSize: 13, fontWeight: '600', letterSpacing: 0.3 }}>OR</Text>
          <View style={{ flex: 1, height: 1, backgroundColor: palette.border }} />
        </View>

        <TouchableOpacity
          onPress={() => void handleGoogleSignIn()} disabled={isBusy}
          style={{ backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: 999, minHeight: 54, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, opacity: isBusy ? 0.7 : 1 }}
        >
          {busy === 'google' ? <ActivityIndicator color={palette.textSoft} /> : <Text style={{ color: palette.text, fontSize: 16, fontWeight: '700' }}>Continue with Google</Text>}
        </TouchableOpacity>

        <Text style={{ color: palette.subtext, fontSize: 13, lineHeight: 20, marginTop: 20 }}>By continuing, you agree to Pond's terms and privacy policy.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 14 }}>
          <TouchableOpacity onPress={() => navigation.navigate('TermsOfUse')}><Text style={{ color: palette.accent, fontSize: 14, fontWeight: '700' }}>Terms of Use</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate('PrivacyPolicy')}><Text style={{ color: palette.accent, fontSize: 14, fontWeight: '700' }}>Privacy Policy</Text></TouchableOpacity>
        </View>
      </View>
    </PublicPageShell>
  );
}
