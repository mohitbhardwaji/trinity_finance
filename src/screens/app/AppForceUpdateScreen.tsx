import React, { useEffect, useRef } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import LottieView from 'lottie-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';
import { createAppGateStyles } from './appGateTheme';

type Props = {
  title: string;
  message: string;
  updateUrl: string;
};

export function AppForceUpdateScreen({ title, message, updateUrl }: Props) {
  const { colors } = useTheme();
  const styles = React.useMemo(() => createAppGateStyles(colors), [colors]);
  const anim = useRef<LottieView>(null);

  useEffect(() => {
    anim.current?.reset();
    anim.current?.play();
  }, []);

  const openStore = () => {
    if (!updateUrl) return;
    void Linking.openURL(updateUrl).catch(() => {});
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.bg }]} edges={['top', 'bottom', 'left', 'right']}>
      <View style={styles.safeFill}>
        <LottieView
          ref={anim}
          source={require('../../assets/lottie/updateApp.json')}
          autoPlay
          loop
          style={styles.lottie}
        />
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.message}>{message}</Text>
        <Pressable style={styles.primaryBtn} onPress={openStore}>
          <Text style={styles.primaryBtnText}>Update now</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
