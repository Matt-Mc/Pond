import React, { useEffect, useId, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import Animated, { cancelAnimation, Easing, SharedValue, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import type { FrogConditions } from '../lib/frogSceneTypes';
import type { PondThemePalette } from '../lib/theme/pondTheme';
import { usePondTheme } from '../lib/theme/PondThemeContext';
import PondFrogArt from './PondFrogArt';
import usePondFrog from './usePondFrog';

export type SceneVariant = 'hero' | 'content' | 'quiet';
interface PondSceneProps { variant?: SceneVariant; scrollY?: SharedValue<number>; active?: boolean }
const skyOffsets = ['0%', '33%', '67%', '100%'];
const horizon = 620;
const overscanX = 20;
const overscanY = 56;
const sceneHeight = 1000;
const heroCardWidth = 540;
export const compactHeroWidth = 960;

function frogPlacement(width: number, height: number, viewBoxWidth: number, variant: SceneVariant) {
  const pixelsPerUnit = Math.max(
    (width + 2 * overscanX) / viewBoxWidth,
    (height + 2 * overscanY) / sceneHeight,
  );
  const hero = variant === 'hero';
  const heroGutter = (width - heroCardWidth) / 2;
  const compactHero = hero && width < compactHeroWidth;
  // xMidYMax slice centers the scene horizontally and pins its bottom below the viewport.
  const screenToSceneX = (left: number) => 800 + (left - width / 2) / pixelsPerUnit;
  const screenToSceneY = (top: number) => sceneHeight + (top - height - overscanY) / pixelsPerUnit;
  if (compactHero) {
    const y = screenToSceneY(height - 38);
    return { x: screenToSceneX(width * 0.55), y, scale: 0.6 / pixelsPerUnit };
  }
  if (hero) {
    return { x: screenToSceneX(heroGutter - 48 * pixelsPerUnit), y: 812, scale: 0.88 };
  }
  return {
    x: screenToSceneX(width < 1024 ? width * 0.52 : (width - 768) / 2 - 52),
    y: Math.min(912, screenToSceneY(height - 24)),
    scale: Math.min(0.55, 0.58 / pixelsPerUnit),
  };
}

function FrogActor({ id, light, motion, palette }: FrogConditions & { id: string; palette: PondThemePalette }) {
  const frame = usePondFrog({ light, motion });
  return <G id={id}><PondFrogArt frame={frame} palette={palette} /></G>;
}

export default function PondScene({ variant = 'content', scrollY, active = true }: PondSceneProps) {
  const { palette: p, phase, sky, nightBlend, motionScale, appearance } = usePondTheme();
  const { width, height } = useWindowDimensions();
  const [bounds, setBounds] = useState<{ width: number; height: number }>();
  const id = useId().replace(/:/g, '');
  const drift = useSharedValue(0);
  const pointerX = useSharedValue(0);
  const pointerY = useSharedValue(0);
  const isTouch = Platform.OS !== 'web' || width < 768 || (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches);
  const amount = active && variant !== 'quiet' ? motionScale * (isTouch ? 0.5 : 1) : 0;
  const cap = variant === 'hero' ? 48 : 20;
  const rich = appearance.atmosphere === 'full' && variant !== 'quiet';
  useEffect(() => {
    if (amount) drift.value = withRepeat(withTiming(1, { duration: 18000, easing: Easing.inOut(Easing.sin) }), -1, true);
    else { cancelAnimation(drift); drift.value = 0; pointerX.value = 0; pointerY.value = 0; }
    return () => cancelAnimation(drift);
  }, [amount]);
  useEffect(() => {
    if (!amount || isTouch || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      pointerX.value = (event.clientX / width - 0.5) * 2;
      pointerY.value = (event.clientY / height - 0.5) * 2;
    };
    const reset = () => { pointerX.value = 0; pointerY.value = 0; };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('blur', reset);
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('blur', reset); };
  }, [amount, isTouch, width, height]);
  const far = useAnimatedStyle(() => ({
    transform: [{ translateY: amount * Math.min(cap, Math.max(0, scrollY?.value || 0) * 0.045) * 0.25 }],
  }));
  const middle = useAnimatedStyle(() => ({
    transform: [
      { translateY: amount * (Math.min(cap, Math.max(0, scrollY?.value || 0) * 0.075) * 0.55 + pointerY.value * 2) },
      { translateX: amount * (drift.value * 6 + pointerX.value * 3) },
    ],
  }));
  const near = useAnimatedStyle(() => ({
    transform: [
      { translateY: amount * Math.max(-cap, Math.min(cap, Math.max(0, scrollY?.value || 0) * 0.1 + pointerY.value * 3)) },
      { translateX: amount * (pointerX.value * 5 - drift.value * 4) },
    ],
  }));
  const compact = width < 600;
  const viewBoxWidth = compact ? 1040 : 1600;
  const viewBox = `${800 - viewBoxWidth / 2} 0 ${viewBoxWidth} ${sceneHeight}`;
  const frog = frogPlacement(bounds?.width ?? width, bounds?.height ?? height, viewBoxWidth, variant);
  const frogMotion: FrogConditions['motion'] = !active || !motionScale || variant === 'quiet'
    ? 'still'
    : variant === 'content' || appearance.atmosphere === 'gentle' ? 'gentle' : 'full';
  const opacity = variant === 'hero' ? 1 : variant === 'content' ? 0.52 : 0.22;
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    onLayout={({ nativeEvent: { layout } }) => setBounds({ width: layout.width, height: layout.height })}
    style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} testID="pond-scene">
    {variant !== 'quiet' && <View style={[StyleSheet.absoluteFill, { opacity }]}>
      <Svg width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="none"
        style={{ backgroundColor: sky.stops[3] }}>
        <Defs>
          <LinearGradient id={id + 'sky'} x1="0%" y1="0%" x2="0%" y2="100%">
            {sky.stops.map((color, index) => <Stop key={skyOffsets[index]} offset={skyOffsets[index]} stopColor={color} />)}
          </LinearGradient>
          <LinearGradient id={id + 'reflection'} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={sky.stops[3]} />
            <Stop offset="36%" stopColor={p.water} />
            <Stop offset="100%" stopColor={p.waterDeep} />
          </LinearGradient>
        </Defs>
        <Rect width="1000" height={horizon} fill={'url(#' + id + 'sky)'} />
        <Rect y={horizon} width="1000" height={1000 - horizon} fill={'url(#' + id + 'reflection)'} />
        <Path d="M-80 701 Q140 620 368 693 T735 687 T1080 665 V1080 H-80Z" fill={p.water} opacity=".24" />
        <Path d="M-80 752 Q140 680 368 745 T735 737 T1080 722" fill="none" stroke={p.pageSoft} strokeWidth="2" opacity=".54" />
      </Svg>
    </View>}
    <Animated.View style={[styles.layer, far, { opacity }]}>
      <Svg width="100%" height="100%" viewBox={viewBox} preserveAspectRatio="xMidYMax slice">
        {variant === 'quiet' && <>
          <Defs>
            <LinearGradient id={id + 'water'} x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={p.water} stopOpacity=".35" />
              <Stop offset="100%" stopColor={p.waterDeep} stopOpacity=".85" />
            </LinearGradient>
            <RadialGradient id={id + 'light'}><Stop offset="0" stopColor={p.light} stopOpacity=".4" /><Stop offset="1" stopColor={p.light} stopOpacity="0" /></RadialGradient>
          </Defs>
          <Ellipse cx="1190" cy="340" rx="440" ry="370" fill={'url(#' + id + 'light)'} />
          <Path d="M-80 620 Q180 515 470 622 T1040 620 T1680 565 V1080 H-80Z" fill={p.water} opacity=".35" />
          <Path d="M-80 710 Q220 585 600 705 T1200 683 T1680 700 V1080 H-80Z" fill={'url(#' + id + 'water)'} />
          <Path d="M-80 760 Q230 675 540 755 T1200 744 T1680 760" fill="none" stroke={p.pageSoft} strokeWidth="2" opacity=".65" />
          <Path d="M-80 900 Q270 818 620 888 T1200 877 T1680 840 V1080 H-80Z" fill={p.waterDeep} opacity=".25" />
        </>}
        <Circle cx={compact ? 800 : 1190} cy={compact ? 128 : 250} r="32" fill={p.light} opacity={nightBlend * 0.65} />
      </Svg>
    </Animated.View>
    <Animated.View style={[styles.layer, middle, { opacity }]}>
      <Svg width="100%" height="100%" viewBox={viewBox} preserveAspectRatio="xMidYMax slice">
        <G fill="none" stroke={p.pageSoft} strokeWidth="2" opacity=".6">
          <Path d="M160 780 Q240 767 320 780 M1130 820 Q1210 806 1310 820 M490 918 Q600 904 715 918" />
          <Ellipse cx="320" cy="862" rx="91" ry="11" /><Ellipse cx="1270" cy="940" rx="120" ry="14" />
          {rich && <><Path d="M70 925 H190 M1050 745 H1130 M600 800 H680" /><Ellipse cx="1060" cy="770" rx="46" ry="6" /></>}
        </G>
        <G fill={p.lily} stroke={p.reed} strokeWidth="2">
          <Path d="M320 850 L365 831 C310 812 244 830 249 849 C254 875 356 873 384 849Z" transform={compact ? 'translate(280 0)' : undefined} />
          <Path d="M1270 927 L1330 906 C1260 885 1175 908 1180 930 C1188 958 1322 958 1350 928Z" transform={compact ? 'translate(-250 0)' : undefined} />
          {rich && <Path d="M1070 765 L1090 750 C1049 738 1010 750 1013 765 C1018 781 1080 783 1100 766Z" />}
        </G>
        {rich && <G fill={p.warmLight} stroke={p.warm} strokeWidth="1.5">
          <Path d="M1270 922 Q1245 907 1255 889 Q1270 894 1270 912 Q1274 884 1288 887 Q1296 911 1270 922Z" />
          <Ellipse cx="1271" cy="922" rx="15" ry="4" fill={p.light} />
        </G>}
        <G transform={`translate(${frog.x} ${frog.y}) scale(${frog.scale})`}>
          <Path
            id={`pond-frog-pad-${id}`}
            d="M2 5 L31 -12 C-8 -23 -52 -10 -49 4 C-42 24 33 23 46 6Z"
            fill={p.lily}
            stroke={p.reed}
            strokeWidth={2}
          />
          <FrogActor id={`pond-frog-actor-${id}`} light={phase} motion={frogMotion} palette={p} />
        </G>
      </Svg>
    </Animated.View>
    <Animated.View style={[styles.layer, near, { opacity }]}>
      <Svg width="100%" height="100%" viewBox={viewBox} preserveAspectRatio="xMidYMax slice">
        <G fill={p.reed} strokeLinecap="round">
          <G transform={compact ? 'translate(450 0)' : undefined}>
            <Path d="M110 1020 Q123 865 90 722 M146 1020 Q144 811 164 672 M183 1020 Q171 874 215 771" fill="none" stroke={p.reed} strokeWidth="6" />
            <Path d="M164 738 L165 670" stroke={p.warm} strokeWidth="19" />
            <Path d="M110 1020 Q39 901 34 838 Q97 873 127 1020Z M151 1020 Q185 899 250 870 Q209 958 171 1020Z" />
          </G>
          <G transform={compact ? 'translate(-470 0)' : undefined}>
            <Path d="M1450 1020 Q1449 861 1491 731 M1500 1020 Q1528 816 1520 674 M1550 1020 Q1548 894 1600 804" fill="none" stroke={p.reed} strokeWidth="7" />
            <Path d="M1520 740 L1520 664" stroke={p.warm} strokeWidth="19" />
            <Path d="M1490 1020 Q1380 925 1384 855 Q1462 920 1508 1020Z M1540 1020 Q1580 876 1650 849 L1590 1020Z" />
          </G>
        </G>
        {rich && <G fill={p.light} opacity={nightBlend}>
          {[[230,680],[1390,655],[1180,805],[355,750],[1470,870],[480,925]].map(([x,y], i) =>
            <G key={i}><Circle cx={x} cy={y} r="9" opacity=".09" /><Circle cx={x} cy={y} r="2.5" opacity=".8" /></G>)}
        </G>}
      </Svg>
    </Animated.View>
  </View>;
}
const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFillObject, top: -overscanY, bottom: -overscanY, left: -overscanX, right: -overscanX },
});
