import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import LottieView from 'lottie-react-native';
import { useTheme } from '../../theme';
import { appUpdateStyles as styles } from './appUpdateStyles';

const UPDATE_ANIMATION = require('../../assets/lottie/updateApp.json');

type Props = {
  title: string;
  message: string;
  buttonLabel: string;
  onPress: () => void;
  animationSource?: React.ComponentProps<typeof LottieView>['source'];
  busy?: boolean;
};

export function AppGateScreen({
  title,
  message,
  buttonLabel,
  onPress,
  animationSource = UPDATE_ANIMATION,
  busy = false,
}: Props) {
  const { colors } = useTheme();
  const animationRef = useRef<LottieView>(null);

  useEffect(() => {
    animationRef.current?.reset();
    animationRef.current?.play();
  }, [animationSource]);

  return (
    <View style={[styles.gateContainer, { backgroundColor: colors.bg }]}>
      <LottieView
        ref={animationRef}
        key={String(animationSource)}
        source={animationSource}
        autoPlay
        loop
        style={styles.gateAnimation}
      />
      <Text style={[styles.gateTitle, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.gateMessage, { color: colors.mutedText }]}>{message}</Text>
      <Pressable
        style={[styles.gateButton, busy && styles.gateButtonDisabled]}
        onPress={onPress}
        disabled={busy}
      >
        {busy ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <Text style={styles.gateButtonText}>{buttonLabel}</Text>
        )}
      </Pressable>
    </View>
  );
}
