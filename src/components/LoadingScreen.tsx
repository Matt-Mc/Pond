import React, { useEffect, useState } from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import Animated, {
    useSharedValue,
    useAnimatedStyle,
    withRepeat,
    withSequence,
    withTiming,
    Easing,
    withDelay
} from 'react-native-reanimated';
import { JUMPING_FROG_IMAGE, FROG_IMAGE } from '../constants/assets';
import { 
  Modal, 
  ModalBackdrop, 
  ModalContent, 
  ModalBody 
} from '../../components/ui/modal';

interface LoadingScreenProps {
    visible: boolean;
    message?: string;
}

const QUOTES = [
    "Slow down.",
    "Connect deeply.",
    "Life at your own pace.",
    "Breathe in.",
    "Just be.",
    "No algorithms, just friends.",
    "Quality over quantity."
];

const MASCOTS = [
    JUMPING_FROG_IMAGE,
    FROG_IMAGE
];

export default function LoadingScreen({ visible, message = "Loading..." }: LoadingScreenProps) {
    const [quote, setQuote] = useState(QUOTES[0]);
    const [mascot, setMascot] = useState(MASCOTS[0]);
    const translateY = useSharedValue(0);

    useEffect(() => {
        if (visible) {
            // Randomize content on show
            setQuote(QUOTES[Math.floor(Math.random() * QUOTES.length)]);
            setMascot(MASCOTS[Math.floor(Math.random() * MASCOTS.length)]);

            // Start animation
            translateY.value = withRepeat(
                withSequence(
                    withTiming(-20, { duration: 600, easing: Easing.out(Easing.quad) }),
                    withTiming(0, { duration: 600, easing: Easing.in(Easing.quad) }),
                    withDelay(200, withTiming(0, { duration: 0 }))
                ),
                -1,
                false
            );
        }
    }, [visible]);

    const animatedStyle = useAnimatedStyle(() => {
        return {
            transform: [{ translateY: translateY.value }],
        };
    });

    if (!visible) return null;

    return (
        <Modal
            isOpen={visible}
            size="full"
        >
            <ModalBackdrop />
            <ModalContent className="bg-pond-page/95 border-0 p-6">
                <ModalBody className="items-center justify-center">
                    <Animated.View style={animatedStyle}>
                        <Image
                            source={mascot}
                            style={{ width: 180, height: 180 }}
                            resizeMode="contain"
                        />
                    </Animated.View>

                    <View className="mt-8 items-center">
                    <Text className="text-pond-accent font-heading italic text-3xl mb-3 text-center">
                        "{quote}"
                    </Text>
                        <Text className="text-pond-subtext text-base font-heading font-medium">
                            {message}
                        </Text>
                    </View>
                </ModalBody>
            </ModalContent>
        </Modal>
    );
}
