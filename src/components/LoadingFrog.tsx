import React, { useEffect } from 'react';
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
import { JUMPING_FROG_IMAGE } from '../constants/assets';

interface LoadingFrogProps {
    message?: string;
    size?: number;
    showQuote?: boolean;
}

export default function LoadingFrog({
    message = "Loading...",
    size = 150,
    showQuote = true
}: LoadingFrogProps) {
    const translateY = useSharedValue(0);

    useEffect(() => {
        translateY.value = withRepeat(
            withSequence(
                withTiming(-20, { duration: 600, easing: Easing.out(Easing.quad) }),
                withTiming(0, { duration: 600, easing: Easing.in(Easing.quad) }),
                withDelay(200, withTiming(0, { duration: 0 })) // Pause at bottom
            ),
            -1,
            false
        );
    }, []);

    const animatedStyle = useAnimatedStyle(() => {
        return {
            transform: [{ translateY: translateY.value }],
        };
    });

    return (
        <View className="items-center justify-center p-6">
            <Animated.View style={animatedStyle}>
                <Image
                    source={JUMPING_FROG_IMAGE}
                    style={{ width: size, height: size }}
                    resizeMode="contain"
                />
            </Animated.View>

            {showQuote && (
                <View className="mt-4 items-center">
                    <Text className="text-pond-accent font-heading italic text-lg mb-1">
                        "Slow down."
                    </Text>
                    <Text className="text-pond-subtext text-sm font-medium">
                        {message}
                    </Text>
                </View>
            )}
        </View>
    );
}
