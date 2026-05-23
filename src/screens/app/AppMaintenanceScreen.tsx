import React, { useEffect, useRef } from 'react';
import { BackHandler, Platform, Pressable, Text, View } from 'react-native';
import LottieView from 'lottie-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';
import { createAppGateStyles } from './appGateTheme';

type Props = {
  title: string;
  message: string;
  estimatedTimeLabel?: string | null;
};

export function AppMaintenanceScreen({ title, message, estimatedTimeLabel }: Props) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createAppGateStyles(colors), [colors]);
  const anim = useRef<LottieView>(null);

  useEffect(() => {
    anim.current?.reset();
    anim.current?.play();
  }, []);

  const handleClose = () => {
    if (Platform.OS === 'android') {
      BackHandler.exitApp();
    }
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]} edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.safeFill}>
        <LottieView
          ref={anim}
          source={require('../../assets/lottie/underMaintainance.json')}
          autoPlay
          loop
          style={styles.lottie}
        />
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.message}>{message}</Text>
        {estimatedTimeLabel ? <Text style={styles.estimated}>{estimatedTimeLabel}</Text> : null}
        <Pressable style={styles.primaryBtn} onPress={handleClose}>
          <Text style={styles.primaryBtnText}>OK</Text>
        </Pressable>
        {Platform.OS === 'ios' ? (
          <Text style={styles.secondaryHint}>You can leave the app from the app switcher.</Text>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
