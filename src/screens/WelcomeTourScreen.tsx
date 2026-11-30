import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import Reanimated, { FadeIn } from 'react-native-reanimated';
import PondScreen, { PondScrollView } from '../components/PondScreen';
import CreatePostBox from '../components/CreatePostBox';
import TourFrog from '../components/TourFrog';
import MomentInviteShare from '../components/MomentInviteShare';
import { useAuth } from '../lib/AuthContext';
import { useToast } from '../lib/ToastContext';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import { checkFriendshipStatus, FROG_ID, sendFriendRequest } from '../lib/friendships';
import { ScreenProps } from '../navigation/types';
import { saveTourProgress, TourProgress, TourStep } from '../lib/welcomeTourProgress';

const steps: TourStep[] = ['welcome', 'frog', 'writing', 'invite'];
const copy = {
  welcome: ['Welcome to Pond', 'Catch up with close friends. Share up to five moments a day, then mark caught up when you’re done reading.'],
  frog: ['Meet Frog', 'Pond’s mascot always accepts. Add Frog to practice making a friend. Frog will be included when you share with All friends.'],
  writing: ['Share your first moment', 'What’s one thing you’d tell a friend over coffee? Write a few lines, check who can see them, then tap Post.'],
  invite: ['Your moment is posted', ''],
};

function TourButton({ label, onPress, primary, disabled }: {
  label: string; onPress: () => void; primary: boolean; disabled: boolean;
}) {
  const { palette: p, motionScale } = usePondTheme();
  const scale = useRef(new Animated.Value(1)).current;
  const [hover, setHover] = useState(false);
  const driver = Platform.OS !== 'web';
  useEffect(() => {
    if (!motionScale || disabled) scale.setValue(1);
    return () => scale.stopAnimation();
  }, [scale, motionScale, disabled]);
  return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }}
    onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)} onPress={onPress}
    onPressIn={() => motionScale && Animated.timing(scale, { toValue: 1 - 0.035 * motionScale,
      duration: 80, useNativeDriver: driver }).start()}
    onPressOut={() => motionScale && Animated.spring(scale, { toValue: 1, stiffness: 320, damping: 23,
      mass: 0.65, useNativeDriver: driver }).start()}>
    <Animated.View style={{ minHeight: 46, justifyContent: 'center', alignItems: 'center', borderRadius: 24,
      paddingHorizontal: primary ? 24 : 10, transform: [{ scale }], opacity: disabled ? 0.7 : 1,
      backgroundColor: primary ? (hover ? p.actionHover : p.action) : (hover ? p.accentSubtle : 'transparent') }}>
      <Text style={{ fontFamily: 'Manrope_700Bold', fontSize: 15, color: primary ? p.onAccent : p.accent }}>{label}</Text>
    </Animated.View>
  </Pressable>;
}

export default function WelcomeTourScreen({ navigation, route }: ScreenProps<'WelcomeTour'>) {
  const { user } = useAuth();
  const { palette: p, motionScale } = usePondTheme();
  const toast = useToast();
  const [progress, setProgress] = useState(route.params);
  const { step } = progress;
  const momentId = progress.step === 'invite' ? progress.postId : undefined;
  const [connected, setConnected] = useState(false);
  const [adding, setAdding] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const addingRef = useRef(false);
  const index = steps.indexOf(step);
  const userId = user?.id;
  useEffect(() => {
    let active = true;
    if (step === 'frog' && user) void checkFriendshipStatus(user.id, FROG_ID).then(result => {
      if (active && result.status === 'accepted') setConnected(true);
    });
    return () => { active = false; };
  }, [step, user?.id]);

  const go = useCallback((next: TourProgress) => {
    Keyboard.dismiss();
    setCelebrating(false);
    if (userId) void saveTourProgress(userId, next)
      .catch(() => toast.showWarning('Your tour progress couldn’t be saved on this device.'));
    setProgress(next);
  }, [userId, toast]);
  const onLand = useCallback(() => {
    if (navigation.isFocused()) go({ step: 'writing' });
  }, [go, navigation]);
  async function addFrog() {
    if (!user || addingRef.current) return;
    addingRef.current = true;
    setAdding(true);
    try {
      if (!await sendFriendRequest(user.id, FROG_ID) &&
          (await checkFriendshipStatus(user.id, FROG_ID)).status !== 'accepted') {
        toast.showError('Frog couldn’t accept just now. Try again or skip this step.');
        return;
      }
      setConnected(true);
      if (navigation.isFocused()) setCelebrating(true);
    } finally { addingRef.current = false; setAdding(false); }
  }
  async function finish(invite: boolean) {
    try { if (userId) await saveTourProgress(userId, 'dismissed'); }
    catch { toast.showWarning('Your tour preference couldn’t be saved.'); }
    if (invite) navigation.replace('Invites');
    else navigation.goBack();
  }
  function button(label: string, onPress: () => void, primary = false, disabled = false) {
    return <TourButton label={label} onPress={onPress} primary={primary} disabled={adding || disabled} />;
  }
  return <PondScreen variant="quiet" style={{ flex: 1 }}>
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <PondScrollView key={step} keyboardShouldPersistTaps="handled" contentContainerStyle={{ alignItems: 'center', paddingHorizontal: 20, paddingVertical: 24 }}>
        <View testID="tour-page" style={{ width: '100%', maxWidth: 560, paddingBottom: 24 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ flex: 1, fontFamily: 'Manrope_700Bold', color: p.accent }}>Step {index + 1} of 4</Text>
            {(step === 'frog' || step === 'writing') && button('Back', () => go({ step: step === 'frog' ? 'welcome' : 'frog' }))}
            {step !== 'invite' && button('Leave tour', () => navigation.goBack())}
          </View>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 12, marginBottom: 36 }}>
            {steps.map((s, i) => <View key={s} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: i <= index ? p.accent : p.border }} />)}
          </View>
          <Reanimated.View entering={motionScale ? FadeIn.duration(180) : undefined}>
            {step === 'welcome' && <Image source={require('../../assets/jumping_frog.png')}
              accessible={false} resizeMode="contain" style={{ alignSelf: 'flex-start', width: 112, height: 96, marginBottom: 16 }} />}
            {step === 'frog' && <TourFrog jumping={celebrating} onLand={onLand} />}
            <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={{ fontFamily: 'Merriweather_400Regular', fontSize: 32, lineHeight: 42, color: p.text, marginBottom: step === 'invite' ? 20 : 0 }}>
              {celebrating ? 'Frog accepted!' : copy[step][0]}
            </Text>
            {step !== 'invite' && <Text style={{ marginTop: 12, marginBottom: 24, color: p.text, fontSize: 16, lineHeight: 25 }}>
              {step === 'frog' && connected ? 'You’re friends with Frog. You can remove Frog anytime in Friends.' : copy[step][1]}
            </Text>}
            {step === 'writing' && <>
              {connected && <Text accessibilityLiveRegion="polite" style={{ color: p.accent, marginBottom: 12 }}>Frog is now in your friends list.</Text>}
              <CreatePostBox startExpanded onPostCreated={postId => go({ step: 'invite', postId })} />
            </>}
            {step === 'invite' && momentId && user && <View style={{ marginBottom: 16 }}>
              <MomentInviteShare key={user.id + ':' + momentId} postId={momentId} userId={user.id} button={button} />
            </View>}
            <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              {step === 'welcome' && button('Get started', () => go({ step: 'frog' }), true)}
              {step === 'frog' && (connected ? button('Continue', () => go({ step: 'writing' }), true) : <>
                {button(adding ? 'Adding Frog…' : 'Add Frog', addFrog, true)}
                {button('Skip this step', () => go({ step: 'writing' }))}
              </>)}
              {step === 'invite' && <>
                {button('Send a general invite', () => void finish(true), !momentId)}
                {button('Go to my feed', () => void finish(false))}
              </>}
            </View>
          </Reanimated.View>
        </View>
      </PondScrollView>
    </KeyboardAvoidingView>
  </PondScreen>;
}
