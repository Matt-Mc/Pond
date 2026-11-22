import React, { useRef, useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { clearDeletedAccountData, deleteMyAccount } from '../lib/accountDeletion';
import { signOutDeletedAccount, supabase } from '../lib/supabase';
import { useToast } from '../lib/ToastContext';

export default function DeleteAccountSection({ userId }: { userId: string }) {
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const working = useRef(false);

  async function confirmDeletion() {
    if (working.current) return;
    working.current = true;
    setBusy(true);
    setError('');
    try {
      if (!deleted) {
        if (needsCode) {
          const factors = await supabase.auth.mfa.listFactors();
          const factor = factors.data?.totp[0];
          if (!factor) throw new Error('Could not load your authenticator. Please try again.');
          const verification = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
          setCode('');
          if (verification.error) throw new Error('Verification failed. Enter a new authenticator code.');
          setNeedsCode(false);
        }
        if (await deleteMyAccount(userId) === 'needs-code') {
          setNeedsCode(true);
          return;
        }
        setDeleted(true);
        toast.showSuccess('Your Pond account has been deleted.');
        try {
          await clearDeletedAccountData(userId);
        } catch {
          toast.showWarning('Some local data could not be cleared. Clear Pond’s app data on this device to remove it.');
        }
      }
      try {
        await signOutDeletedAccount(userId);
      } catch {
        setError('Your account has been deleted. Retry signing out on this device.');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Account deletion could not finish. Please try again.');
    } finally {
      working.current = false;
      setBusy(false);
    }
  }

  return (
    <View className="mb-12">
      <Text className="text-2xl font-heading font-semibold text-pond-danger mb-4">Danger Zone</Text>
      <View className="bg-pond-surface border border-pond-danger/30 rounded-3xl p-6 shadow-soft-xs">
        {confirming ? <>
          <Text className="text-pond-text text-base font-semibold">Delete your Pond account?</Text>
          <Text className="text-pond-subtext text-sm my-2">
            Pond removes your uploaded photos first, then deletes your login, profile, posts, comments, reactions, connections and posting history. You can’t undo this. If deletion is interrupted, retry it here.
          </Text>
          <Text className="text-pond-subtext text-sm mb-2">
            Sign-in records can keep your account ID, email and IP address. Your ID may also remain in the audience list on someone else’s post. Pond clears drafts on this device. Other devices and people who saved photos may still have copies.
          </Text>
          {needsCode && !deleted && <>
            <Text className="text-pond-text mt-2">Authenticator code</Text>
            <TextInput accessibilityLabel="Authenticator code" value={code} onChangeText={setCode}
              keyboardType="number-pad" maxLength={6} editable={!busy}
              className="text-pond-text border border-pond-sand rounded-xl p-3 my-2" />
          </>}
          {!!error && <Text accessibilityRole="alert" className="text-pond-danger my-2">{error}</Text>}
          <View className="flex-row flex-wrap gap-4 mt-2">
            {!deleted && <TouchableOpacity accessibilityRole="button" disabled={busy} className="py-3"
              onPress={() => { setConfirming(false); setNeedsCode(false); setCode(''); setError(''); }}>
              <Text className="text-pond-text font-medium">Cancel</Text>
            </TouchableOpacity>}
            <TouchableOpacity accessibilityRole="button" disabled={busy || (!deleted && needsCode && code.length !== 6)}
              className="py-3" onPress={confirmDeletion}>
              <Text className="text-pond-danger font-semibold">
                {deleted ? 'Finish signing out' : busy ? 'Deleting account…' : 'Permanently delete account'}
              </Text>
            </TouchableOpacity>
          </View>
        </> : <TouchableOpacity accessibilityRole="button" accessibilityLabel="Delete Account"
          onPress={() => setConfirming(true)} className="py-2">
          <Text className="text-pond-danger text-base font-medium mb-1">Delete Account</Text>
          <Text className="text-pond-subtext text-sm">Review what Pond removes and which records remain before you confirm.</Text>
        </TouchableOpacity>}
      </View>
    </View>
  );
}
