import React, { useRef, useState, useEffect, useCallback } from 'react';
import { View, Text, Platform, ScrollView, ActivityIndicator, Pressable } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { useFocusEffect } from '@react-navigation/native';
import Svg, { Path } from 'react-native-svg';
import { supabase } from '../lib/supabase';
import { uploadPostImage } from '../lib/storage';
import { useAuth } from '../lib/AuthContext';
import { useDrafts } from '../lib/useDrafts';
import { hasDraftContent } from '../lib/drafts';
import { useToast } from '../lib/ToastContext';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { weeklyQuestion, weeklyQuestionPreview } from '../lib/weeklyQuestion';
import { usePersonalPonds } from '../lib/personalPonds';
import { emptyEvent, eventFields } from '../lib/eventDetails';
import { showConfirm } from '../lib/alerts';
import { Button, ButtonText } from './ui';
import Avatar from './Avatar';
import LazyImage from './LazyImage';
import PostContent from './PostContent';
import PostEditor from './PostEditor';
import EventForm from './EventForm';
import PostAudiencePicker from './PostAudiencePicker';

const ICONS = {
  photo: 'M4 5h16v14H4z M4 16l5-5 4 4 3-3 4 4 M15.5 9h.01',
  more: 'M5 12h.2 M12 12h.2 M19 12h.2',
  down: 'm6 9 6 6 6-6',
  close: 'm6 6 12 12 M18 6 6 18',
};

const Icon = ({ name, color }: { name: keyof typeof ICONS; color: string }) => (
  <Svg width={18} height={18} viewBox="0 0 24 24" aria-hidden accessible={false}>
    <Path d={ICONS[name]} fill="none" stroke={color} strokeWidth={name === 'more' ? 3.5 : 1.8} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

function ComposerAction({ label, icon, accessibilityLabel, expanded, disabled, onPress }: {
  label?: string; icon?: keyof typeof ICONS; accessibilityLabel?: string; expanded?: boolean; disabled?: boolean; onPress: () => void;
}) {
  const { palette: p } = usePondTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel || label} accessibilityState={{ disabled, expanded }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({
        minWidth: 44, minHeight: 44, paddingHorizontal: 10, borderRadius: 12,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7,
        backgroundColor: pressed || expanded ? p.accentLight : 'transparent', opacity: disabled ? 0.5 : 1,
      })}>
      {icon && <Icon name={icon} color={p.accent} />}
      {label && <Text style={{ color: p.accent, fontFamily: 'Manrope_600SemiBold', fontSize: 14 }}>{label}</Text>}
    </Pressable>
  );
}

export default function CreatePostBox(props: { onPostCreated: (postId?: string) => void; startExpanded?: boolean }) {
  const { user } = useAuth();
  return user ? <WritingSpace key={user.id} userId={user.id} {...props} /> : null;
}

function WritingSpace({ userId, onPostCreated, startExpanded = false }: { onPostCreated: (postId?: string) => void; startExpanded?: boolean; userId: string }) {
  const toast = useToast();
  const { profile } = useAuth();
  const { palette: p } = usePondTheme();
  const drafts = useDrafts(userId);
  const { active } = drafts;
  const { ponds, status: pondStatus, reload: reloadPonds } = usePersonalPonds(userId);
  const selectedPond = ponds.find(x => x.id === active.audience?.pondId);
  const audienceMatches = !active.audience || (pondStatus === 'ready' && !!selectedPond && selectedPond.recipient_ids.join(',') === active.audience.recipientIds.join(','));
  const audienceLabel = !active.audience ? 'All friends' : selectedPond?.name || 'Selected Pond';

  const [preview, setPreview] = useState(false);
  const [opened, setOpened] = useState(startExpanded);
  const [editorFocus, setEditorFocus] = useState(0);
  const [eventError, setEventError] = useState('');
  const [panel, setPanel] = useState<'audience' | 'drafts' | 'more' | null>(null);
  const [showFormatting, setShowFormatting] = useState(false);
  const [isPosting, setIsPosting] = useState(false);
  const [addingImages, setAddingImages] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [todayCount, setTodayCount] = useState<number | null>(null);
  const [question, setQuestion] = useState(() => Platform.OS === 'web' && typeof window !== 'undefined' && weeklyQuestionPreview(window.location) ? weeklyQuestion(new Date()) : undefined);
  const busy = useRef(false);

  const savedDrafts = drafts.book.drafts.filter(hasDraftContent);
  const full = todayCount !== null && todayCount >= 5;
  const locked = isPosting || addingImages || !drafts.ready;
  const expanded = opened || hasDraftContent(active);
  const publishLabel = active.event ? 'Share event' : 'Post';
  const quietly = (pr: Promise<void>) => { void pr.catch(() => {}); };
  const openWriter = () => { setPanel(null); setOpened(true); setPreview(false); setEditorFocus(n => n + 1); };

  useEffect(() => { setShowFormatting(false); setEventError(''); }, [active.id]);
  useEffect(() => {
    if (question?.nextMonday === undefined) return;
    const refresh = () => setQuestion(weeklyQuestion(new Date()));
    const t = setTimeout(refresh, Math.max(0, question.nextMonday - Date.now()));
    window.addEventListener('focus', refresh);
    return () => { clearTimeout(t); window.removeEventListener('focus', refresh); };
  }, [question?.nextMonday]);

  const refreshCount = useCallback(async () => {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const { count, error } = await supabase.from('posts').select('*', { count: 'exact', head: true }).eq('user_id', userId).gte('created_at', start.toISOString());
    if (!error) setTodayCount(count);
  }, [userId]);
  useFocusEffect(useCallback(() => { void refreshCount(); }, [refreshCount]));
  useEffect(() => {
    const nextDay = new Date(); nextDay.setHours(24, 0, 0, 0);
    const t = setTimeout(() => void refreshCount(), nextDay.getTime() - Date.now() + 100);
    return () => clearTimeout(t);
  }, [refreshCount, todayCount]);

  const revokeBlobs = (uris: string[]) => { if (Platform.OS === 'web') uris.filter(u => u.startsWith('blob:')).forEach(u => URL.revokeObjectURL(u)); };

  const addImages = async (uris: string[]) => {
    if (busy.current || !drafts.ready) { revokeBlobs(uris); return; }
    busy.current = true; setAddingImages(true); setOpened(true);
    const room = 5 - active.imageUris.length;
    try {
      if (uris.length > room) toast.showInfo('You can keep up to five photos in a post.');
      const images = await Promise.all(uris.slice(0, room).map(async uri => {
        const img = await manipulateAsync(uri, [{ resize: { width: 1280 } }], { compress: 0.8, format: SaveFormat.JPEG, base64: true });
        if (!img.base64) throw new Error('The photo could not be saved.');
        return `data:image/jpeg;base64,${img.base64}`;
      }));
      if (images.length) await drafts.update({ imageUris: [...active.imageUris, ...images] });
    } catch { toast.showError('Photos could not be saved. Please try again.'); }
    finally { revokeBlobs(uris); busy.current = false; setAddingImages(false); }
  };

  const pickImages = async () => {
    if (busy.current || locked) return;
    try {
      if (Platform.OS !== 'web' && !(await ImagePicker.requestMediaLibraryPermissionsAsync()).granted) {
        return toast.showWarning('Allow photo access to add a picture.');
      }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 5 - active.imageUris.length, quality: 0.9 });
      if (!res.canceled) await addImages(res.assets.map(a => a.uri));
    } catch { toast.showError('The photo picker could not be opened. Please try again.'); }
  };

  const post = async () => {
    if (busy.current || locked || !audienceMatches || !hasDraftContent(active)) return;
    let event = {};
    try { if (active.event) event = eventFields(active.event); setEventError(''); }
    catch (e) { setEventError((e as Error).message); return; }
    busy.current = true; setIsPosting(true); setUploadProgress(0);
    try {
      const start = new Date(); start.setHours(0, 0, 0, 0);
      const { count, error: ce } = await supabase.from('posts').select('*', { count: 'exact', head: true }).eq('user_id', userId).gte('created_at', start.toISOString());
      if (ce) throw ce;
      setTodayCount(count);
      if (count !== null && count >= 5) return toast.showInfo('Five moments shared today. Your draft can wait until tomorrow.');
      let done = 0;
      const imageUrls = await Promise.all(active.imageUris.map(async u => { const url = await uploadPostImage(u, userId); setUploadProgress(++done); return url; }));
      const audience = active.audience ? { pond_id: active.audience.pondId, recipient_ids: active.audience.recipientIds } : {};
      const { data, error } = await supabase.from('posts').insert({ user_id: userId, content: active.content.trim(), image_url: imageUrls.length ? imageUrls : null, ...event, ...audience }).select('id').single();
      if (error) throw error;
      try { await drafts.remove(active.id); } catch { toast.showWarning('Posted, but the saved draft could not be cleared on this device.'); }
      setPreview(false); setPanel(null); setOpened(false); setTodayCount((count || 0) + 1);
      onPostCreated(data.id); toast.showSuccess('Your moment is in the pond.');
    } catch (e: any) {
      if (active.audience && e?.message?.includes('This Pond changed')) { reloadPonds(); toast.showError('This Pond changed. Review its friends before sharing.'); }
      else toast.showError('Your post could not be shared. Your writing is still here; try again when you’re ready.');
    } finally { busy.current = false; setIsPosting(false); }
  };

  const closeWriter = async () => {
    try {
      if (hasDraftContent(active)) { await drafts.retry(); await drafts.start(); toast.showSuccess('Saved for another moment. Find it in Drafts.'); }
      else if (active.audience) await drafts.update({ audience: undefined });
      setPanel(null); setOpened(false); setPreview(false); setShowFormatting(false);
    } catch { toast.showError('Your draft couldn’t be saved yet. Please retry.'); }
  };

  const toggleEvent = async () => {
    if (active.event && !(await showConfirm('Remove event details?', 'Keep your note and photos, and remove the event fields from this draft?'))) return;
    setEventError(''); setPanel(null); setPreview(false);
    quietly(drafts.update({ event: active.event ? undefined : emptyEvent() }));
  };

  const dropProps = Platform.OS === 'web' ? {
    onDragOver: (e: any) => { e.preventDefault(); if (!locked) setIsDragging(true); },
    onDragLeave: (e: any) => { if (!e.currentTarget.contains(e.relatedTarget)) setIsDragging(false); },
    onDrop: (e: any) => {
      e.preventDefault(); setIsDragging(false);
      const files = (Array.from(e.dataTransfer.files) as File[]).filter(f => f.type.startsWith('image/'));
      if (!files.length) toast.showInfo('Drop a photo here to add it to your post.');
      else void addImages(files.map(f => URL.createObjectURL(f)));
    },
  } : {};

  const actionStyle = { minHeight: 44, justifyContent: 'center' as const, paddingHorizontal: 12, borderRadius: 12 };

  return (
    <View {...dropProps} testID="writing-space" style={{ backgroundColor: p.surface, borderRadius: 24, borderWidth: 1, borderColor: isDragging ? p.accent : p.border, marginBottom: 24, overflow: 'hidden' }}>
      <View style={{ paddingHorizontal: 18, paddingTop: expanded ? 16 : 12, paddingBottom: expanded ? 4 : 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Avatar avatarUrl={profile?.avatar_url} displayName={profile?.display_name || 'You'} size="sm" />
        {expanded ? <>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Share with ${audienceLabel}`} accessibilityState={{ expanded: panel === 'audience', disabled: locked }}
              disabled={locked} onPress={() => setPanel(panel === 'audience' ? null : 'audience')}
              style={({ pressed }) => ({ minHeight: 44, maxWidth: '100%', alignSelf: 'flex-start', justifyContent: 'center', backgroundColor: pressed ? p.accentLight : 'transparent' })}>
              <Text style={{ color: p.subtext, fontSize: 12 }}>Share with</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text numberOfLines={1} style={{ flexShrink: 1, color: p.accent, fontFamily: 'Manrope_700Bold', fontSize: 16 }}>{audienceLabel}</Text>
                <Icon name="down" color={p.accent} />
              </View>
            </Pressable>
          </View>
          {hasDraftContent(active)
            ? <ComposerAction label="Save for later" disabled={locked} onPress={closeWriter} />
            : <ComposerAction icon="close" accessibilityLabel="Close composer" disabled={locked} onPress={closeWriter} />}
        </> : <>
          <Pressable accessibilityRole="button" accessibilityLabel="Start a post" disabled={locked} onPress={openWriter}
            style={({ pressed }) => ({ flex: 1, minHeight: 44, justifyContent: 'center', backgroundColor: pressed ? p.accentLight : 'transparent' })}>
            <Text style={{ color: p.text, fontFamily: 'Manrope_600SemiBold', fontSize: 17 }}>Share a moment</Text>
          </Pressable>
          {savedDrafts.length > 0 && <ComposerAction label={`Drafts (${savedDrafts.length})`} expanded={panel === 'drafts'} disabled={locked} onPress={() => setPanel(panel === 'drafts' ? null : 'drafts')} />}
        </>}
      </View>

      {drafts.loadError ? (
        <View style={{ padding: 20 }}>
          <Text accessibilityRole="alert" style={{ color: p.danger }}>Your saved drafts couldn’t be opened. Retry to protect your writing.</Text>
          <Button variant="outline" onPress={drafts.load}><ButtonText>Retry drafts</ButtonText></Button>
        </View>
      ) : !drafts.ready ? <ActivityIndicator color={p.accent} style={{ padding: 30 }} /> : <>
        {panel === 'drafts' && (
          <View style={{ backgroundColor: p.pageSoft, padding: 16, gap: 8, borderTopWidth: 1, borderColor: p.border }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ flex: 1, color: p.subtext, fontSize: 13 }}>Drafts on this device</Text>
              <ComposerAction icon="close" accessibilityLabel="Close drafts" onPress={() => setPanel(null)} />
            </View>
            <ScrollView style={{ maxHeight: 230 }} keyboardShouldPersistTaps="handled">
              {!savedDrafts.length && <Text style={{ color: p.subtext, paddingVertical: 12 }}>Start a thought below. We’ll keep it here for you.</Text>}
              {savedDrafts.map(d => (
                <View key={d.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
                  <Pressable accessibilityRole="button" disabled={locked} onPress={() => { quietly(drafts.open(d.id)); openWriter(); }}
                    style={{ flex: 1, backgroundColor: d.id === active.id ? p.accentLight : p.surface, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: d.id === active.id ? p.accent : p.border }}>
                    <Text numberOfLines={1} style={{ color: p.text, fontSize: 14 }}>{d.event ? d.event.title.trim() || 'An event in the making' : d.content.replace(/[#*_>`]/g, '').trim() || 'A photo moment'}</Text>
                    <Text style={{ color: p.subtext, fontSize: 11, marginTop: 4 }}>{d.id === active.id ? 'Writing now · ' : ''}{new Date(d.updatedAt).toLocaleDateString()}{d.imageUris.length ? ` · ${d.imageUris.length} photos` : ''}</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel="Delete draft" disabled={locked} style={actionStyle} onPress={async () => { if (await showConfirm('Delete draft?', 'Delete this saved draft and its photos?')) quietly(drafts.remove(d.id)); }}>
                    <Text style={{ color: p.danger, fontSize: 18 }}>×</Text>
                  </Pressable>
                </View>
              ))}
            </ScrollView>
            <Pressable accessibilityRole="button" disabled={locked} style={actionStyle} onPress={() => { quietly(drafts.start()); openWriter(); }}>
              <Text style={{ color: p.accent, fontWeight: '600' }}>+ Start another thought</Text>
            </Pressable>
          </View>
        )}
        {expanded && <>
          <PostAudiencePicker ponds={ponds} open={panel === 'audience'} status={pondStatus} disabled={locked} needsReview={pondStatus === 'ready' && !audienceMatches} onRetry={reloadPonds} onDismiss={() => setPanel(null)}
            onChoose={pond => { quietly(drafts.update({ audience: pond ? { pondId: pond.id, recipientIds: pond.recipient_ids } : undefined })); setPanel(null); }} />
          {active.event && (
            <View style={{ padding: 20, paddingTop: 4, backgroundColor: p.pageSoft }}>
              <EventForm value={active.event} disabled={locked} onChange={ev => { setEventError(''); quietly(drafts.update({ event: ev })); }} />
              {!!eventError && <Text accessibilityRole="alert" style={{ color: p.danger, marginTop: 12 }}>{eventError}</Text>}
            </View>
          )}
          <View style={{ display: preview ? 'none' : 'flex' }}>
            <PostEditor key={active.id} value={active.content} onChange={content => quietly(drafts.update({ content }))} disabled={locked} placeholder={question?.text} showFormatting={showFormatting} focusRequest={editorFocus} onImages={uris => void addImages(uris)} />
          </View>
          {preview && (
            <View testID="post-preview" style={{ padding: 20, minHeight: 112 }}>
              {active.content.trim() ? <PostContent content={active.content} /> : <Text style={{ color: p.subtext }}>{active.imageUris.length ? 'Your photos will appear below.' : 'Your words will appear here as your friends will see them.'}</Text>}
            </View>
          )}
          {active.imageUris.length > 0 && (
            <ScrollView horizontal style={{ marginHorizontal: 20, marginBottom: 16 }} contentContainerStyle={{ gap: 10 }}>
              {active.imageUris.map((uri, i) => (
                <View key={i} style={{ width: 112, height: 112 }}>
                  <LazyImage source={{ uri }} style={{ width: 112, height: 112, borderRadius: 12 }} resizeMode="cover" />
                  {!preview && (
                    <Pressable disabled={locked} accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`} onPress={() => quietly(drafts.update({ imageUris: active.imageUris.filter((_, idx) => idx !== i) }))}
                      style={{ position: 'absolute', right: 2, top: 2, width: 44, height: 44, borderRadius: 22, backgroundColor: p.surface, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ color: p.text }}>×</Text>
                    </Pressable>
                  )}
                </View>
              ))}
            </ScrollView>
          )}
          {isDragging && <Text style={{ color: p.accent, padding: 16, textAlign: 'center' }}>Drop your photos into this moment</Text>}
          {full && <Text style={{ color: p.subtext, paddingHorizontal: 20, paddingBottom: 12, fontSize: 13 }}>Five moments shared today. Keep writing; your draft will be here tomorrow.</Text>}
          <View style={{ marginHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderColor: p.border, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            {preview
              ? <ComposerAction label="Back to writing" disabled={locked} onPress={openWriter} />
              : <ComposerAction icon="photo" label={addingImages ? 'Preparing…' : 'Photos'} accessibilityLabel="Add photos" disabled={locked || active.imageUris.length >= 5} onPress={pickImages} />}
            {!preview && <ComposerAction icon="more" label="More" expanded={panel === 'more'} disabled={locked} onPress={() => setPanel(panel === 'more' ? null : 'more')} />}
            <Button accessibilityLabel={active.audience ? `${publishLabel} to ${audienceLabel}` : publishLabel} isDisabled={locked || !audienceMatches || !hasDraftContent(active) || full} onPress={post} style={{ marginLeft: 'auto', borderRadius: 24, minHeight: 44, paddingHorizontal: 24 }}>
              <ButtonText>{isPosting ? (active.imageUris.length ? `Sharing ${uploadProgress}/${active.imageUris.length}…` : 'Sharing…') : publishLabel}</ButtonText>
            </Button>
          </View>
          {panel === 'more' && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, backgroundColor: p.pageSoft, paddingHorizontal: 16, paddingVertical: 8 }}>
              <ComposerAction label={showFormatting ? 'Hide formatting' : 'Format text'} disabled={locked} onPress={() => { setPanel(null); setShowFormatting(v => !v); }} />
              <ComposerAction label={active.event ? 'Remove event' : 'Plan an event'} disabled={locked} onPress={toggleEvent} />
              <ComposerAction label="Preview" disabled={locked || !hasDraftContent(active)} onPress={() => { setPanel(null); setPreview(true); }} />
              <ComposerAction label={`Drafts (${savedDrafts.length})`} disabled={locked} onPress={() => setPanel('drafts')} />
            </View>
          )}
          {(hasDraftContent(active) || drafts.status === 'error' || todayCount === 4) && (
            <View style={{ paddingHorizontal: 20, paddingBottom: 12, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              {(hasDraftContent(active) || drafts.status === 'error') && (
                <Text accessibilityLiveRegion="polite" style={{ color: drafts.status === 'error' ? p.danger : p.subtext, fontSize: 12 }}>
                  {drafts.status === 'error' ? 'Draft not saved. Keep this window open and copy your writing before leaving.' : drafts.status === 'saving' ? 'Saving…' : 'Saved on this device'}
                </Text>
              )}
              {drafts.status === 'error' && <ComposerAction label="Retry save" onPress={() => quietly(drafts.retry())} />}
              {todayCount === 4 && <Text style={{ color: p.subtext, fontSize: 12 }}>1 moment left today</Text>}
            </View>
          )}
        </>}
      </>}
    </View>
  );
}