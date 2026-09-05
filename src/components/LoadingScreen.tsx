import React, { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import Animated, {
    FadeIn
} from 'react-native-reanimated';
import { 
  Modal, 
  ModalBackdrop, 
  ModalContent, 
  ModalBody 
} from '../../components/ui/modal';
import FloatingLogoMark from './FloatingLogoMark';
import { usePondTheme } from '../lib/theme/PondThemeContext';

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

export default function LoadingScreen({ visible, message = "Loading..." }: LoadingScreenProps) {
    const [quote, setQuote] = useState(QUOTES[0]);
    const { palette, motionScale } = usePondTheme();

    useEffect(() => {
        if (visible) {
            // Randomize content on show
            setQuote(QUOTES[Math.floor(Math.random() * QUOTES.length)]);
        }
    }, [visible]);

    if (!visible) return null;

    return (
        <Modal
            isOpen={visible}
            size="full"
        >
            <ModalBackdrop />
            <ModalContent
                className="border-0 p-0"
                style={{ backgroundColor: palette.page }}
            >
                <ModalBody className="items-center justify-center">
                    <Animated.View entering={motionScale ? FadeIn.duration(300) : undefined}>
                        <FloatingLogoMark size={180} />
                    </Animated.View>

                    <View className="mt-8 items-center">
                        <Text
                            style={{
                                color: palette.accent,
                                fontSize: 30,
                                fontStyle: 'italic',
                                fontWeight: '600',
                                marginBottom: 12,
                                textAlign: 'center',
                            }}
                        >
                            "{quote}"
                        </Text>
                        <Text
                            style={{
                                color: palette.subtext,
                                fontSize: 16,
                                fontWeight: '500',
                            }}
                        >
                            {message}
                        </Text>
                    </View>
                </ModalBody>
            </ModalContent>
        </Modal>
    );
}
