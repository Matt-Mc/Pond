import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { EventFields, EventRsvp, PostWithProfile, RsvpStatus } from '../types/database';
import { eventCalendar, eventFields, eventToDraft, formatEventTime, EventDraft } from '../lib/eventDetails';
import { saveEventCalendar } from '../lib/saveEventCalendar';
import { supabase } from '../lib/supabase';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { showConfirm } from '../lib/alerts';
import EventForm from './EventForm';

export default function EventCard({ post, currentUserId }: { post: PostWithProfile; currentUserId?: string }) {
  const { palette: p } = usePondTheme();
  const [event, setEvent] = useState<EventFields>(post);
  const [responses, setResponses] = useState<EventRsvp[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<EventDraft | null>(null);
  const [now, setNow] = useState(Date.now());
  const lock = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { setEvent(post); }, [post]);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(timer); }, []);
  const load = useCallback(async () => {
    const [details, rsvps] = await Promise.all([
      supabase.from('posts').select('event_title,event_starts_at,event_ends_at,event_location,event_timezone,event_cancelled').eq('id', post.id).single(),
      supabase.from('event_rsvps').select('post_id,user_id,status').eq('post_id', post.id),
    ]);
    if (!mounted.current) return;
    if (details.error || rsvps.error || !details.data?.event_title) {
      setReady(false); setError('Event details couldn’t be refreshed. Try again.'); return;
    }
    setEvent(details.data); setResponses(rsvps.data || []); setReady(true); setNow(Date.now());
  }, [post.id]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  const host = currentUserId === post.user_id;
  const closed = !!event.event_cancelled || Date.parse(event.event_starts_at!) <= now;
  const ended = Date.parse(event.event_ends_at!) <= now;
  const own = responses.find(response => response.user_id === currentUserId)?.status;
  const time = formatEventTime(event);
  const run = async (action: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try { await action(); }
    catch (reason) { if (mounted.current) setError(reason instanceof Error ? reason.message : 'Couldn’t save that change. Please try again.'); }
    finally { lock.current = false; if (mounted.current) setBusy(false); }
  };
  const respond = (status: RsvpStatus) => run(async () => {
    const { error: failure } = own === status
      ? await supabase.from('event_rsvps').delete().eq('post_id', post.id).eq('user_id', currentUserId!).select('post_id')
      : await supabase.from('event_rsvps').upsert({ post_id: post.id, user_id: currentUserId!, status }, { onConflict: 'post_id,user_id' }).select('post_id');
    if (failure) { await load(); throw new Error('Your response wasn’t saved. The event may have changed; please try again.'); }
    await load();
  });
  const update = (changes: EventFields) => run(async () => {
    const { data, error: failure } = await supabase.from('posts').update(changes).eq('id', post.id).eq('user_id', currentUserId!).select('*').single();
    if (failure || !data) throw new Error('Event changes weren’t saved. Please try again.');
    setEvent(data); setEditing(null);
  });
  const action = { minHeight: 44, paddingHorizontal: 12, borderRadius: 22, justifyContent: 'center' as const };
  return <View testID={`event-${post.id}`} style={{ marginBottom: 18, padding: 18, borderRadius: 20, borderWidth: 1, borderColor: p.border, backgroundColor: p.pageSoft, gap: 14 }}>
    <View style={{ flexDirection: 'row', gap: 14 }}>
      <View style={{ width: 58, height: 68, borderRadius: 14, backgroundColor: p.surface, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: p.accent, fontSize: 11, textTransform: 'uppercase', fontWeight: '600' }}>{time.month}</Text>
        <Text style={{ color: p.text, fontSize: 27, fontFamily: 'Manrope_600SemiBold' }}>{time.day}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: event.event_cancelled ? p.danger : p.subtext, fontSize: 10, letterSpacing: 1.5, marginBottom: 5 }}>{event.event_cancelled ? 'CANCELLED' : ended ? 'PAST EVENT' : closed ? 'HAPPENING NOW' : 'LET’S GET TOGETHER'}</Text>
        <Text accessibilityRole="header" style={{ color: p.text, fontSize: 21, fontFamily: 'Manrope_600SemiBold' }}>{event.event_title}</Text>
      </View>
    </View>
    <View style={{ gap: 5 }}>
      <Text style={{ color: p.text, fontSize: 13 }}>{time.date}</Text>
      <Text style={{ color: p.subtext, fontSize: 13 }}>{time.time}</Text>
      {!!event.event_location && <Text selectable style={{ color: p.text, fontSize: 13, marginTop: 4 }}>{event.event_location}</Text>}
    </View>
    {ready ? <Text accessibilityLiveRegion="polite" style={{ color: p.subtext, fontSize: 12 }}>
      {1 + responses.filter(response => response.status === 'going').length} going · {responses.filter(response => response.status === 'maybe').length} maybe{host ? ' · You’re hosting' : ''}
    </Text> : <ActivityIndicator color={p.accent} />}
    {!host && currentUserId && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {([['going', 'Going'], ['maybe', 'Maybe'], ['not_going', 'Can’t make it']] as const).map(([status, label]) => <Pressable key={status} accessibilityRole="button"
        aria-pressed={own === status}
        accessibilityState={{ selected: own === status, disabled: busy || closed || !ready }} disabled={busy || closed || !ready} onPress={() => void respond(status)}
        style={[action, { backgroundColor: own === status ? p.action : p.surface, borderWidth: 1, borderColor: own === status ? p.action : p.border, opacity: closed ? 0.6 : 1 }]}>
        <Text style={{ color: own === status ? p.onAccent : p.text, fontSize: 12 }}>{label}</Text>
      </Pressable>)}
    </View>}
    {editing ? <View style={{ gap: 12 }}>
      <EventForm value={editing} onChange={setEditing} disabled={busy} />
      <Text style={{ color: p.subtext, fontSize: 11 }}>Friends will see the updated details here. Calendar copies need to be updated separately.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Pressable accessibilityRole="button" disabled={busy} style={[action, { backgroundColor: p.action }]} onPress={() => {
          try { void update(eventFields(editing)); } catch (reason) { setError((reason as Error).message); }
        }}><Text style={{ color: p.onAccent }}>Save event</Text></Pressable>
        <Pressable accessibilityRole="button" disabled={busy} style={action} onPress={() => { setEditing(null); setError(''); }}><Text style={{ color: p.subtext }}>Keep current details</Text></Pressable>
      </View>
    </View> : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
      {!event.event_cancelled && !ended && <Pressable accessibilityRole="button" disabled={busy || !ready} style={action}
        onPress={() => void run(() => saveEventCalendar(eventCalendar({ ...event, id: post.id }), post.id))}><Text style={{ color: p.accent, fontSize: 12 }}>Add to calendar</Text></Pressable>}
      {host && !event.event_cancelled && !ended && <>
        {!closed && <Pressable accessibilityRole="button" disabled={busy || !ready} style={action} onPress={() => setEditing(eventToDraft(event))}><Text style={{ color: p.accent, fontSize: 12 }}>Edit event</Text></Pressable>}
        <Pressable accessibilityRole="button" disabled={busy || !ready} style={action} onPress={async () => {
          if (await showConfirm('Cancel this event?', 'Friends will see that the event is cancelled. Their existing calendar copies won’t update automatically.')) void update({ event_cancelled: true });
        }}><Text style={{ color: p.danger, fontSize: 12 }}>Cancel event</Text></Pressable>
      </>}
    </View>}
    {!!error && <View><Text accessibilityRole="alert" style={{ color: p.danger, fontSize: 12 }}>{error}</Text>
      <Pressable accessibilityRole="button" disabled={busy} style={action} onPress={() => { setError(''); void load(); }}><Text style={{ color: p.accent, fontSize: 12 }}>Refresh event</Text></Pressable></View>}
  </View>;
}
