import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, Linking, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import QRCode from 'react-native-qrcode-svg';
import AppearanceSettings from '../components/AppearanceSettings';
import DeleteAccountSection from '../components/DeleteAccountSection';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import Avatar from '../components/Avatar';
import LoadingFrog from '../components/LoadingFrog';
import { BackHeader, Button, ButtonText, FormControl, FormControlLabel, FormControlLabelText, Input, InputField, Switch, Textarea, TextareaInput } from '../components/ui';
import { useAuth } from '../lib/AuthContext';
import { uploadProfileImage, deleteProfileImage } from '../lib/storage';
import { supabase } from '../lib/supabase';
import { downloadUserDataAsJson } from '../lib/dataExport';
import { showConfirm } from '../lib/alerts';
import { isAdmin } from '../lib/admin';
import { useToast } from '../lib/ToastContext';
import { ScreenProps } from '../navigation/types';
import { usePondTheme } from '../lib/theme/PondThemeContext';

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View className="mb-8">
    <Text className="text-2xl font-heading font-semibold text-pond-text mb-4">{title}</Text>
    <View className="bg-pond-surface border border-pond-sand/50 rounded-3xl p-6 shadow-soft-xs">{children}</View>
  </View>
);

const ToggleRow = ({ title, desc, value, onChange, disabled, trackColor, className = '' }: {
  title: string; desc: string; value: boolean; onChange: (v: boolean) => void;
  disabled?: boolean; trackColor: { false: string; true: string }; className?: string;
}) => (
  <View className={`flex-row items-center justify-between ${className}`}>
    <View className="flex-1 mr-4">
      <Text className="text-pond-text font-medium mb-1">{title}</Text>
      <Text className="text-pond-subtext text-sm">{desc}</Text>
    </View>
    <Switch value={value} onValueChange={onChange} disabled={disabled} trackColor={trackColor} thumbColor="#fff" />
  </View>
);

export default function SettingsScreen({ navigation }: ScreenProps<'Settings'>) {
  const { user, signOut, refreshProfile, setCachedProfile } = useAuth();
  const toast = useToast();
  const { palette } = usePondTheme();
  const track = { false: palette.border, true: palette.accent };

  const [displayName, setDisplayName] = useState(user?.user_metadata?.display_name || '');
  const [originalDisplayName, setOriginalDisplayName] = useState(user?.user_metadata?.display_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [bio, setBio] = useState('');
  const [prefs, setPrefs] = useState({ showOwn: false, showEmail: false, notify: true, friendReq: true, comments: true });
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [status, setStatus] = useState({ uploading: false, saving: false, loading: true, loadErr: false, exporting: false, admin: false });
  const [mfa, setMfa] = useState<{ enabled: boolean; loading: boolean; busy: boolean; setup: boolean; uri: string | null; secret: string | null; factorId: string | null; code: string }>({
    enabled: false, loading: false, busy: false, setup: false, uri: null, secret: null, factorId: null, code: '',
  });
  const savedAvatar = useRef<string | null>(null);
  const savingRef = useRef(false);

  const loadProfile = async () => {
    setStatus(s => ({ ...s, loading: true, loadErr: false }));
    try {
      const [{ data: p, error: pe }, { data: s, error: se }] = await Promise.all([
        supabase.from('profiles').select('avatar_url, bio, display_name').eq('id', user?.id).single(),
        supabase.from('profile_settings').select('show_own_posts_in_feed, show_email, notifications_enabled, notify_friend_requests, notify_comments').eq('user_id', user?.id).single(),
      ]);
      if (pe) throw pe;
      if (se) throw se;
      savedAvatar.current = p?.avatar_url || null;
      setAvatarUrl(p?.avatar_url || null);
      setBio(p?.bio || '');
      setDisplayName(p?.display_name || '');
      setOriginalDisplayName(p?.display_name || '');
      setPrefs(cur => ({
        showOwn: s?.show_own_posts_in_feed ?? cur.showOwn,
        showEmail: s?.show_email ?? cur.showEmail,
        notify: s?.notifications_enabled ?? cur.notify,
        friendReq: s?.notify_friend_requests ?? cur.friendReq,
        comments: s?.notify_comments ?? cur.comments,
      }));
    } catch (error) {
      console.error('Error loading profile:', error);
      setStatus(s => ({ ...s, loadErr: true }));
    } finally {
      setStatus(s => ({ ...s, loading: false }));
    }
  };

  const check2FA = async () => {
    setMfa(m => ({ ...m, loading: true }));
    try {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) throw error;
      setMfa(m => ({ ...m, enabled: (data?.totp || []).some(f => f.status === 'verified') }));
    } catch (e) { console.error('Error checking 2FA status:', e); }
    finally { setMfa(m => ({ ...m, loading: false })); }
  };

  useEffect(() => {
    if (!user?.id) return;
    void isAdmin(user.id, user.email).then(admin => setStatus(s => ({ ...s, admin })));
    void loadProfile();
    void check2FA();
  }, [user?.id]);

  const handleSaveProfile = async () => {
    if (!user?.id || savingRef.current || status.uploading || status.loading || status.loadErr) return;
    savingRef.current = true;
    setStatus(s => ({ ...s, saving: true }));
    try {
      const now = new Date().toISOString();
      const tasks: Promise<any>[] = [
        supabase.from('profiles').update({ display_name: displayName, bio, avatar_url: avatarUrl, updated_at: now }).eq('id', user.id).select('id').single() as any,
        supabase.from('profile_settings').update({
          show_own_posts_in_feed: prefs.showOwn, show_email: prefs.showEmail,
          notifications_enabled: prefs.notify, notify_friend_requests: prefs.friendReq,
          notify_comments: prefs.comments, updated_at: now,
        }).eq('user_id', user.id).select('user_id').single() as any,
      ];
      if (displayName !== originalDisplayName) tasks.push(supabase.auth.updateUser({ data: { display_name: displayName } }));
      const [pRes, sRes, mRes] = await Promise.allSettled(tasks);
      const errOf = (r?: PromiseSettledResult<any>) => !r ? null : r.status === 'rejected' ? r.reason : r.value?.error;
      const [pErr, sErr, mErr] = [errOf(pRes), errOf(sRes), errOf(mRes)];
      if (!pErr) {
        const prev = savedAvatar.current;
        savedAvatar.current = avatarUrl;
        if (prev && prev !== avatarUrl) {
          try { await deleteProfileImage(prev, user.id); }
          catch { toast.showWarning('Profile saved, but the old stored photo could not be removed.'); }
        }
      }
      if (pErr && sErr) throw new Error('Failed to update profile and settings');
      if (pErr || sErr || mErr) {
        const failed = [pErr && 'profile database', sErr && 'settings database', mErr && 'authentication metadata'].filter(Boolean);
        toast.showWarning(`Some changes could not be saved: ${failed.join(', ')}. Your edits are still here; please retry.`);
        return;
      }
      setOriginalDisplayName(displayName);
      setCachedProfile({ display_name: displayName, bio, avatar_url: avatarUrl || undefined, updated_at: now });
      await refreshProfile();
      toast.showSuccess('Profile settings saved successfully!');
    } catch (e) {
      console.error('Error saving profile:', e);
      toast.showError('Failed to save profile settings. Please try again.');
    } finally {
      savingRef.current = false;
      setStatus(s => ({ ...s, saving: false }));
    }
  };

  const pickImage = async () => {
    if (!user?.id || savingRef.current || status.uploading) return;
    try {
      const { status: perm } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm !== 'granted') return toast.showWarning('Sorry, we need camera roll permissions to upload a profile picture.');
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
      if (res.canceled || !res.assets[0]) return;
      setStatus(s => ({ ...s, uploading: true }));
      try {
        setAvatarUrl(await uploadProfileImage(res.assets[0].uri, user.id));
        toast.showSuccess('Profile picture uploaded! Remember to click "Save Changes" to save your changes.');
      } catch (e) {
        console.error('Error uploading profile picture:', e);
        toast.showError('Failed to upload profile picture. Please try again.');
      } finally { setStatus(s => ({ ...s, uploading: false })); }
    } catch (e) {
      console.error('Error picking image:', e);
      toast.showError('Failed to pick image. Please try again.');
    }
  };

  const removePicture = async () => {
    if (!user?.id || !avatarUrl || savingRef.current || status.uploading) return;
    const ok = await showConfirm('Remove Profile Picture', 'Remove this picture from your profile? Choose Save Changes to update your profile. Pond then tries to delete the previously saved file. Its public link can still work if file removal fails.');
    if (!ok) return;
    setAvatarUrl(null);
    toast.showSuccess('Choose Save Changes to finish removing your profile picture.');
  };

  const handleDownloadData = async () => {
    if (!user?.id) return;
    setStatus(s => ({ ...s, exporting: true }));
    try {
      await downloadUserDataAsJson(user.id, displayName || 'user');
      toast.showSuccess('Your data has been downloaded successfully!');
    } catch (e) {
      console.error('Error downloading data:', e);
      toast.showError('Failed to download data. Please try again.');
    } finally { setStatus(s => ({ ...s, exporting: false })); }
  };

  const handleClearCache = async () => {
    if (!(await showConfirm('Clear Cache?', 'This clears downloaded app files and reloads the app. Your login, drafts, appearance, and reading progress will be kept.'))) return;
    try {
      if (Platform.OS === 'web' && 'caches' in window) {
        const names = await caches.keys();
        await Promise.all(names.filter(n => n.startsWith('pond-')).map(n => caches.delete(n)));
      }
      toast.showSuccess('Cache cleared! Reloading app...');
      setTimeout(() => { if (Platform.OS === 'web') window.location.reload(); }, 1000);
    } catch (e) {
      console.error('Error clearing cache:', e);
      toast.showError('Failed to clear cache. Please try again.');
    }
  };

  const toggle2FA = async () => {
    setMfa(m => ({ ...m, busy: true }));
    try {
      if (mfa.enabled) {
        if (!(await showConfirm('Disable 2FA', 'Are you sure you want to disable two-factor authentication? This will make your account less secure.'))) return;
        const { data, error } = await supabase.auth.mfa.listFactors();
        if (error) throw error;
        for (const f of data?.totp || []) {
          const { error: ue } = await supabase.auth.mfa.unenroll({ factorId: f.id });
          if (ue) throw ue;
        }
        toast.showSuccess('Two-factor authentication has been disabled.');
        await check2FA();
      } else {
        const { data: existing } = await supabase.auth.mfa.listFactors();
        for (const f of (existing?.totp || []).filter(x => x.status === 'unverified')) {
          await supabase.auth.mfa.unenroll({ factorId: f.id }).catch(() => {});
        }
        const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `${displayName || 'User'}'s Authenticator` });
        if (error) throw error;
        if (data) setMfa(m => ({ ...m, uri: data.totp.uri, secret: data.totp.secret, factorId: data.id, setup: true }));
      }
    } catch (e: any) {
      console.error('2FA error:', e);
      toast.showError(`Failed to ${mfa.enabled ? 'disable' : 'start'} 2FA: ${e.message || 'Please try again.'}`);
    } finally { setMfa(m => ({ ...m, busy: false })); }
  };

  const verify2FA = async () => {
    if (!mfa.code || !mfa.factorId) return toast.showError('Please enter the verification code from your authenticator app');
    setMfa(m => ({ ...m, busy: true }));
    try {
      const { data: ch, error: ce } = await supabase.auth.mfa.challenge({ factorId: mfa.factorId });
      if (ce) throw ce;
      const { error: ve } = await supabase.auth.mfa.verify({ factorId: mfa.factorId, challengeId: ch.id, code: mfa.code });
      if (ve) throw ve;
      toast.showSuccess('Two-factor authentication has been enabled successfully!');
      setMfa(m => ({ ...m, setup: false, code: '', uri: null, secret: null, factorId: null }));
      await check2FA();
    } catch (e) {
      console.error('Error verifying 2FA code:', e);
      toast.showError('Invalid verification code. Please try again.');
    } finally { setMfa(m => ({ ...m, busy: false })); }
  };

  const cancel2FA = async () => {
    if (mfa.factorId) await supabase.auth.mfa.unenroll({ factorId: mfa.factorId }).catch(() => {});
    setMfa(m => ({ ...m, setup: false, code: '', uri: null, secret: null, factorId: null }));
    await check2FA();
  };

  const unavailable = status.loading ? <LoadingFrog message="Loading your settings..." /> : status.loadErr ? (
    <View className="py-6">
      <Text accessibilityRole="alert" className="text-pond-text mb-4">Your settings couldn’t be loaded. Please retry before editing.</Text>
      <Button onPress={() => void loadProfile()}><ButtonText>Retry loading settings</ButtonText></Button>
      {user && <DeleteAccountSection key={user.id} userId={user.id} />}
    </View>
  ) : null;

  return (
    <PondScreen className="flex-1 bg-pond-page">
      <BackHeader label="Back to Profile" onBack={() => navigation.goBack()} />
      <PondScrollView className="flex-1">
        <View className="w-full max-w-3xl mx-auto px-4 py-6">
          <Text className="text-3xl font-heading font-bold text-pond-text mb-8">Account Settings</Text>
          <AppearanceSettings />
          {unavailable ?? <>
            <Section title="Profile & Privacy">
              <Text className="text-pond-text font-medium mb-3">Profile Picture</Text>
              <Text className="text-pond-subtext text-sm mb-3">Anyone can view an uploaded profile picture without signing in.</Text>
              <View className="flex-row items-center mb-4">
                <Avatar avatarUrl={avatarUrl} displayName={displayName} size="lg" className="mr-4" />
                <View className="flex-1">
                  <TouchableOpacity onPress={pickImage} disabled={status.uploading} className="bg-pond-sand/20 border border-pond-sand/50 px-4 py-2 mb-2 rounded-full">
                    {status.uploading
                      ? <View className="flex-row items-center justify-center"><LoadingFrog size={40} showQuote={false} message="Uploading..." /></View>
                      : <Text className="text-pond-text text-center font-medium text-sm">{avatarUrl ? 'Change Picture' : 'Upload Picture'}</Text>}
                  </TouchableOpacity>
                  {avatarUrl && !status.uploading && (
                    <TouchableOpacity onPress={removePicture} className="bg-pond-danger-light border border-pond-danger/30 px-4 py-2 rounded-full">
                      <Text className="text-pond-danger text-center font-medium text-sm">Remove Picture</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              <FormControl className="mb-4">
                <FormControlLabel><FormControlLabelText>Display Name</FormControlLabelText></FormControlLabel>
                <Input className="border-pond-sand bg-pond-page"><InputField placeholder="Your display name" value={displayName} onChangeText={setDisplayName} /></Input>
              </FormControl>
              <FormControl className="mb-4">
                <FormControlLabel><FormControlLabelText>Email</FormControlLabelText></FormControlLabel>
                <Input className="border-pond-sand bg-pond-page"><InputField placeholder="your@email.com" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" /></Input>
              </FormControl>
              <FormControl className="mb-2">
                <FormControlLabel><FormControlLabelText>Bio</FormControlLabelText></FormControlLabel>
                <Textarea className="border-pond-sand bg-pond-page"><TextareaInput placeholder="Tell us about yourself..." value={bio} onChangeText={setBio} maxLength={200} className="min-h-[80px]" /></Textarea>
              </FormControl>
              <Text className="text-pond-subtext text-xs mb-6 text-right">{bio.length}/200 characters</Text>

              <View className="border-t border-pond-sand/30 pt-4 mb-4">
                <Text className="text-pond-text font-semibold mb-3 text-base">Privacy Settings</Text>
                <ToggleRow title="Show Email on Profile" desc="Display your email address on your profile" value={prefs.showEmail} onChange={v => setPrefs(p => ({ ...p, showEmail: v }))} trackColor={track} className="mb-4" />
              </View>
              <View className="border-t border-pond-sand/30 pt-4 mb-6">
                <Text className="text-pond-text font-semibold mb-3 text-base">Feed Settings</Text>
                <ToggleRow title="Show My Posts in Feed" desc="Include your own posts in your feed" value={prefs.showOwn} onChange={v => setPrefs(p => ({ ...p, showOwn: v }))} trackColor={track} />
              </View>
              <View className="border-t border-pond-sand/30 pt-4 mb-6">
                <Text className="text-pond-text font-semibold mb-3 text-base">Notification Settings</Text>
                <ToggleRow title="Enable Notifications" desc="Turn on notifications for Pond" value={prefs.notify} onChange={v => setPrefs(p => ({ ...p, notify: v }))} trackColor={track} className="mb-4" />
                <View className={`pl-4 border-l-2 border-pond-sand/30 ${!prefs.notify ? 'opacity-50' : ''}`}>
                  <ToggleRow title="Friend Requests" desc="When someone sends or accepts a friend request" value={prefs.friendReq} onChange={v => setPrefs(p => ({ ...p, friendReq: v }))} disabled={!prefs.notify} trackColor={track} className="mb-4" />
                  <ToggleRow title="Comments" desc="When someone comments on your posts" value={prefs.comments} onChange={v => setPrefs(p => ({ ...p, comments: v }))} disabled={!prefs.notify} trackColor={track} />
                </View>
              </View>
              <Button onPress={handleSaveProfile} isDisabled={status.saving || status.uploading} className="rounded-full">
                {status.saving ? (
                  <View className="flex-row items-center justify-center">
                    <LoadingFrog size={20} showQuote={false} message="" />
                    <ButtonText className="ml-2">Saving Changes...</ButtonText>
                  </View>
                ) : <ButtonText>Save Changes</ButtonText>}
              </Button>
            </Section>

            <Section title="Security">
              <View className="py-3 border-b border-pond-sand/30">
                <Text className="text-pond-text text-base font-medium">Connected Account</Text>
                <Text className="text-pond-subtext text-sm mt-1">Your account is connected via {user?.app_metadata?.provider === 'apple' ? 'Apple' : 'Google'}. Manage your account security through your provider.</Text>
              </View>
              <TouchableOpacity onPress={toggle2FA} disabled={mfa.busy || mfa.loading} className="py-3 border-b border-pond-sand/30">
                <ToggleRow
                  title="Two-Factor Authentication"
                  desc={mfa.loading ? 'Checking status...' : mfa.enabled ? 'Enabled' : 'Add an extra layer of security to your account'}
                  value={mfa.enabled} onChange={() => void toggle2FA()} disabled={mfa.busy || mfa.loading} trackColor={track}
                />
              </TouchableOpacity>
              {mfa.setup && (
                <View className="py-4">
                  <View className="bg-pond-sand/10 p-4 rounded-xl mb-4 border border-pond-sand/30">
                    <Text className="text-pond-text font-semibold mb-2">Setup Authenticator App</Text>
                    <View className="items-center mb-6 bg-white p-4 rounded-xl self-center">{mfa.uri && <QRCode value={mfa.uri} size={200} />}</View>
                    <Text className="text-pond-text text-center mb-2">Scan this QR code with your authenticator app (like Google Authenticator or Authy).</Text>
                    <Text className="text-pond-subtext text-center text-xs mb-4 select-all">Secret: {mfa.secret}</Text>
                    <FormControl className="mb-6">
                      <FormControlLabel><FormControlLabelText>Verification Code</FormControlLabelText></FormControlLabel>
                      <Input className="border-pond-sand bg-pond-page">
                        <InputField placeholder="000000" value={mfa.code} onChangeText={c => setMfa(m => ({ ...m, code: c }))} keyboardType="number-pad" maxLength={6} className="text-center tracking-widest font-mono" />
                      </Input>
                    </FormControl>
                    <View className="flex-row gap-2">
                      <Button onPress={verify2FA} isDisabled={mfa.busy} className="flex-1 rounded-full">
                        <ButtonText className="text-sm">{mfa.busy ? 'Verifying...' : 'Verify & Enable'}</ButtonText>
                      </Button>
                      <Button onPress={cancel2FA} isDisabled={mfa.busy} variant="outline" className="flex-1 border-pond-border rounded-full">
                        <ButtonText className="text-sm">Cancel</ButtonText>
                      </Button>
                    </View>
                  </View>
                </View>
              )}
              <TouchableOpacity onPress={signOut} className="py-3"><Text className="text-pond-text text-base">Sign Out</Text></TouchableOpacity>
            </Section>

            <Section title="Community">
              <TouchableOpacity onPress={() => Linking.openURL('https://discord.gg/f5D5hhB7tq')} className="py-3 flex-row items-center justify-between">
                <View className="flex-1">
                  <Text className="text-pond-text text-base font-medium">Join us on Discord</Text>
                  <Text className="text-pond-subtext text-sm mt-1">Connect with other Pond users, share feedback, and get support.</Text>
                </View>
                <Text className="text-2xl">💬</Text>
              </TouchableOpacity>
            </Section>

            <Section title="Data & Storage">
              <TouchableOpacity onPress={handleDownloadData} disabled={status.exporting} className="py-3 border-b border-pond-sand/30 flex-row items-center justify-between">
                <View className="flex-1">
                  <Text className="text-pond-text text-base font-medium">Download My Data</Text>
                  <Text className="text-pond-subtext text-sm mt-1">{status.exporting ? 'Preparing download...' : 'Get a copy of your posts and profile data'}</Text>
                </View>
                {status.exporting && <LoadingFrog size={20} showQuote={false} message="" />}
              </TouchableOpacity>
              {Platform.OS === 'web' && (
                <TouchableOpacity onPress={handleClearCache} className="py-3">
                  <Text className="text-pond-text text-base font-medium">Clear Cache</Text>
                  <Text className="text-pond-subtext text-sm mt-1">Free up space and fix loading issues</Text>
                </TouchableOpacity>
              )}
            </Section>

            {user && <DeleteAccountSection key={user.id} userId={user.id} />}
            {status.admin && (
              <View className="mb-8">
                <TouchableOpacity onPress={() => navigation.navigate('AdminDashboard')} className="bg-pond-action py-3 rounded-full">
                  <Text className="text-pond-on-accent text-center font-bold">Admin Dashboard</Text>
                </TouchableOpacity>
              </View>
            )}
            <View className="items-center mb-8"><Text className="text-pond-subtext text-xs">Pond v1.0.0 • Built with Expo & Supabase</Text></View>
          </>}
        </View>
      </PondScrollView>
    </PondScreen>
  );
}
