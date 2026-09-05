import { usePondTheme } from '../lib/theme/PondThemeContext';
import React from 'react';
import { Pressable, PressableProps, ViewStyle, StyleProp } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

/*
 * ScalePressable - Custom component providing unique scale animation on press
 * 
 * This component provides scale animation functionality that is not available in Gluestack Pressable.
 * While most TouchableOpacity instances have been migrated to Gluestack, this component is kept
 * for its unique animation behavior used in buttons where a subtle scale effect enhances UX.
 * 
 * If future Gluestack Pressable adds similar animation support, this can be deprecated.
 */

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
    const { motionScale } = usePondTheme();
    const pressed = useSharedValue(false);

    const animatedStyle = useAnimatedStyle(() => {
        return {
            transform: [{ scale: motionScale ? withSpring(pressed.value ? 1 - (1 - scale) * motionScale : 1, { damping: 15, stiffness: 300 }) : 1 }],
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
