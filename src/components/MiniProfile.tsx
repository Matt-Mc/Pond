import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { GestureResponderEvent, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { ScreenProps } from '../navigation/types';
import { supabase } from '../lib/supabase';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { BannerColour, Post } from '../types/database';
import { BannerChoices, ProfileBanner } from './ProfileBanner';
import { Button, ButtonText } from '@/components/ui/button';
import Avatar from './Avatar';
import PrivatePostImage from './PrivatePostImage';

type Identity = { display_name?: string | null; avatar_url?: string | null };
type Pin = Pick<Post, 'id' | 'created_at' | 'content' | 'event_title' | 'image_url'>;
type Selection = { id: string; identity?: Identity; anchor?: { left: number; right: number; top: number } };
export type OpenProfile = (id: string, identity?: Identity, event?: GestureResponderEvent) => void;
const ProfileContext = createContext<OpenProfile | null>(null);

export function useMiniProfile() {
  const open = useContext(ProfileContext);
  if (!open) throw new Error('MiniProfileProvider is missing');
  return open;
}

export function MiniProfileProvider({ viewerId, children }: { viewerId?: string; children: React.ReactNode }) {
  const [selected, setSelected] = useState<Selection | null>(null);
  const open = useCallback<OpenProfile>((id, identity, event) => {
    const trigger = Platform.OS === 'web'
      ? event?.currentTarget instanceof Element ? event.currentTarget : document.activeElement
      : null;
    const anchor = trigger && trigger !== document.body ? trigger.getBoundingClientRect() : undefined;
    setSelected({ id, identity, anchor });
  }, []);
  return <ProfileContext.Provider value={open}>
    {children}
    {viewerId && selected && <ProfileCard key={selected.id} selected={selected} viewerId={viewerId} onClose={() => setSelected(null)} />}
  </ProfileContext.Provider>;
}

function pinExcerpt(pin: Pin) {
  const text = pin.content?.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^\s{0,3}(?:#{1,6}|>|[-*])\s+/gm, '').replace(/(\*\*|__|~~|`)(.+?)\1/g, '$2')
    .replace(/\s+/g, ' ').trim();
  return pin.event_title || text || (pin.image_url?.length ? 'Photo post' : 'Pinned post');
}

function ProfileCard({ selected, viewerId, onClose }: { selected: Selection; viewerId: string; onClose: () => void }) {
  const { palette: p } = usePondTheme();
  const navigation = useNavigation<ScreenProps<'Feed'>['navigation']>();
  const { width, height } = useWindowDimensions();
  const [cardHeight, setCardHeight] = useState(400);
  const [profile, setProfile] = useState<Identity & { bio?: string; banner_colour?: BannerColour }>(selected.identity || {});
  const [draftColour, setDraftColour] = useState<BannerColour | null>(null);
  const [savingBanner, setSavingBanner] = useState(false);
  const [bannerError, setBannerError] = useState(false);
  const [pins, setPins] = useState<Pin[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setStatus('loading');
      try {
        // The signed-in viewer's post policies apply to this filtered preview too.
        const [person, moments] = await Promise.all([
          supabase.from('profiles').select('*').eq('id', selected.id).abortSignal(controller.signal).single(),
          supabase.from('posts').select('id,created_at,content,event_title,image_url').eq('user_id', selected.id).eq('is_pinned', true)
            .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(3).abortSignal(controller.signal),
        ]);
        if (controller.signal.aborted) return;
        if (!person.error && person.data) setProfile(person.data);
        if (person.error || moments.error) throw new Error();
        setPins(moments.data); setStatus('ready');
      } catch {
        if (!controller.signal.aborted) setStatus('error');
      }
    }
    void load();
    return () => controller.abort();
  }, [selected.id, attempt]);

  const savedColour = profile.banner_colour ?? 'pond';
  function cancelEdit() {
    setDraftColour(null);
    setBannerError(false);
  }
  function dismiss() {
    if (savingBanner) return;
    if (draftColour !== null) cancelEdit();
    else onClose();
  }
  async function saveBanner() {
    if (viewerId !== selected.id || !draftColour || savingBanner) return;
    setSavingBanner(true); setBannerError(false);
    try {
      const { data, error } = await supabase.from('profiles').update({ banner_colour: draftColour })
        .eq('id', viewerId).select('banner_colour').single();
      if (error) throw error;
      setProfile(current => ({ ...current, banner_colour: data.banner_colour }));
      setDraftColour(null);
    } catch {
      setBannerError(true);
    } finally { setSavingBanner(false); }
  }

  const name = profile.display_name || (status === 'loading' ? 'Loading profile…' : 'Pond member');
  const sheet = width < 600;
  const cardWidth = sheet ? width : 344;
  const anchor = selected.anchor;
  const left = anchor && anchor.right + 10 + cardWidth <= width - 12 ? anchor.right + 10
    : anchor && anchor.left - 10 >= cardWidth + 12 ? anchor.left - cardWidth - 10
    : (width - cardWidth) / 2;
  const top = Math.max(12, Math.min(anchor?.top ?? (height - cardHeight) / 2, height - cardHeight - 12));

  return <Modal transparent visible onRequestClose={dismiss} animationType="none">
    <SafeAreaProvider><SafeAreaView style={{ flex: 1, justifyContent: sheet ? 'flex-end' : 'center' }}>
      <Pressable accessible={false} tabIndex={-1} onPress={dismiss} style={[StyleSheet.absoluteFill, { backgroundColor: p.overlay, opacity: sheet ? 0.42 : 0.16 }]} />
      <View testID="mini-profile" accessibilityViewIsModal accessibilityLabel="Mini profile"
        onLayout={event => setCardHeight(event.nativeEvent.layout.height)}
        style={[{ width: cardWidth, maxHeight: sheet ? '90%' : '94%', borderRadius: 24, borderWidth: 1, borderColor: p.border,
          backgroundColor: p.surface, overflow: 'hidden', boxShadow: '0 10px 36px rgba(15,35,26,0.18)' },
          sheet ? { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 } : { position: 'absolute', left, top }]}>
        <ScrollView bounces={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>
          <ProfileBanner colour={draftColour ?? savedColour} />
          <View style={{ paddingHorizontal: 20, marginTop: -30, paddingBottom: 16, alignItems: 'flex-start' }}>
            <View style={{ padding: 4, borderRadius: 48, backgroundColor: p.surface }}>
              <Avatar size="lg" displayName={profile.display_name || '…'} avatarUrl={profile.avatar_url} />
            </View>
            <Text accessibilityRole="header" style={{ marginTop: 6, fontFamily: 'Manrope_700Bold', color: p.text, fontSize: 24 }}>{name}</Text>
            {!!profile.bio && <Text numberOfLines={2} style={{ marginTop: 4, fontSize: 14, lineHeight: 20, color: p.textSoft }}>{profile.bio}</Text>}
          </View>
          {viewerId === selected.id && profile.banner_colour && draftColour === null && <Pressable
            accessibilityRole="button" accessibilityLabel="Edit banner" onPress={() => setDraftColour(savedColour)}
            style={({ pressed }) => ({ position: 'absolute', top: 8, right: 56, minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}>
            <Text style={{ backgroundColor: p.surface, color: p.text, borderRadius: 15, paddingHorizontal: 12,
              lineHeight: 30, fontFamily: 'Manrope_600SemiBold', fontSize: 13 }}>Edit banner</Text>
          </Pressable>}
          <Pressable accessibilityRole="button" accessibilityLabel={draftColour === null ? 'Close mini profile' : 'Cancel banner edit'} disabled={savingBanner} onPress={dismiss}
            style={({ pressed }) => ({ position: 'absolute', right: 8, top: 8, width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}>
            <Text style={{ color: p.text, backgroundColor: p.surface, borderRadius: 16, width: 30, lineHeight: 30, textAlign: 'center', fontSize: 22 }}>×</Text>
          </Pressable>
          {draftColour !== null ? <BannerChoices value={draftColour} disabled={savingBanner}
            onChange={colour => { setDraftColour(colour); setBannerError(false); }} /> :
          <View style={{ marginHorizontal: 20, paddingTop: 14, paddingBottom: 12, borderTopWidth: 1, borderColor: p.border }}>
            <Text accessibilityRole="header" style={{ fontFamily: 'Manrope_700Bold', color: p.text, fontSize: 15 }}>Pinned posts</Text>
            {status === 'ready' && pins.map(pin => {
              const photo = Array.isArray(pin.image_url) ? pin.image_url[0] : pin.image_url;
              return <Pressable key={pin.id} accessibilityRole="button" accessibilityLabel={pinExcerpt(pin)}
              onPress={() => { onClose(); navigation.navigate('Post', { postId: pin.id }); }}
              style={({ pressed }) => ({ minHeight: 52, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.65 : 1 })}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text numberOfLines={2} style={{ fontSize: 15, lineHeight: 21, color: p.text }}>{pinExcerpt(pin)}</Text>
                <Text style={{ fontSize: 12, color: p.textSoft }}>{new Date(pin.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</Text>
              </View>
              {!!photo && <View style={{ width: 48, height: 48, overflow: 'hidden', borderRadius: 10, backgroundColor: p.surfaceMuted }}>
                <PrivatePostImage reference={photo} style={{ width: 48, height: 48 }} resizeMode="cover" />
              </View>}
              <Text aria-hidden style={{ fontSize: 22, color: p.accent }}>›</Text>
            </Pressable>; })}
            {(status !== 'ready' || !pins.length) && <Text accessibilityLiveRegion="polite" style={{ marginVertical: 10, fontSize: 14, color: p.textSoft }}>
              {status === 'error' ? 'Couldn’t load this profile.' : status === 'loading' ? 'Loading pins…' : 'No pinned posts to show.'}
            </Text>}
            {status === 'error' && <Pressable accessibilityRole="button" onPress={() => setAttempt(value => value + 1)} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text style={{ color: p.accent }}>Try again</Text>
            </Pressable>}
          </View>}
        </ScrollView>
        {draftColour !== null ? <>
          {bannerError && <Text accessibilityRole="alert" style={{ color: p.danger, marginHorizontal: 20, marginBottom: 8 }}>
            Couldn’t save your banner. Try again.
          </Text>}
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', flexWrap: 'wrap', paddingHorizontal: 20, paddingBottom: 16, gap: 8 }}>
            <Button variant="outline" isDisabled={savingBanner} onPress={cancelEdit}><ButtonText>Cancel</ButtonText></Button>
            <Button isDisabled={savingBanner || draftColour === savedColour} onPress={saveBanner}>
              <ButtonText>{savingBanner ? 'Saving…' : 'Save banner'}</ButtonText>
            </Button>
          </View>
        </> : <Pressable accessibilityRole="button" onPress={() => {
          onClose();
          if (viewerId === selected.id) navigation.navigate('Profile');
          else navigation.navigate('UserProfile', { userId: selected.id });
        }} style={({ pressed }) => ({ marginHorizontal: 20, marginBottom: 16, minHeight: 44, borderRadius: 14,
          alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? p.accentLight : p.pageSoft, borderWidth: 1, borderColor: p.border })}>
          <Text style={{ fontFamily: 'Manrope_600SemiBold', color: p.accent, fontSize: 14 }}>View full profile</Text>
        </Pressable>}
      </View>
    </SafeAreaView></SafeAreaProvider>
  </Modal>;
}
