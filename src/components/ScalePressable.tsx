import React from 'react';
import { Pressable, PressableProps, ViewStyle, StyleProp } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

interface ScalePressableProps extends PressableProps {
    scale?: number;
    style?: StyleProp<ViewStyle>;
    children: React.ReactNode;
    className?: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function ScalePressable({
    scale = 0.96,
    style,
    children,
    className,
    ...props
}: ScalePressableProps) {
    const pressed = useSharedValue(false);

    const animatedStyle = useAnimatedStyle(() => {
        return {
            transform: [{ scale: withSpring(pressed.value ? scale : 1, { damping: 15, stiffness: 300 }) }],
        };
    });

    return (
        <AnimatedPressable
            {...props}
            className={className}
            style={[style, animatedStyle]}
            onPressIn={(e) => {
                pressed.value = true;
                props.onPressIn?.(e);
            }}
            onPressOut={(e) => {
                pressed.value = false;
                props.onPressOut?.(e);
            }}
        >
            {children}
        </AnimatedPressable>
    );
}
