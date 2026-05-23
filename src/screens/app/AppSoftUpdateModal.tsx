import React, { useEffect, useRef } from 'react';
import { Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import LottieView from 'lottie-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';

type Props = {
  visible: boolean;
  title: string;
  message: string;
  updateUrl: string;
  onLater: () => void;
};

export function AppSoftUpdateModal({ visible, title, message, updateUrl, onLater }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const anim = useRef<LottieView>(null);

  useEffect(() => {
    if (visible) {
      anim.current?.reset();
      anim.current?.play();
    }
  }, [visible]);

  const openStore = () => {
    if (!updateUrl) return;
    void Linking.openURL(updateUrl).catch(() => {});
  };

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent>
      <View style={[styles.backdrop, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <View style={[styles.card, { backgroundColor: colors.white, borderColor: colors.border }]}>
          <LottieView
            ref={anim}
            source={require('../../assets/lottie/updateApp.json')}
            autoPlay
            loop
            style={styles.lottie}
          />
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          <Text style={[styles.message, { color: colors.mutedText }]}>{message}</Text>
          <View style={styles.actions}>
            <Pressable
              style={[styles.btn, styles.later, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={onLater}>
              <Text style={[styles.laterText, { color: colors.text }]}>Later</Text>
            </Pressable>
            <Pressable style={[styles.btn, styles.update, { backgroundColor: colors.primary }]} onPress={openStore}>
              <Text style={styles.updateText}>Update</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 20,
    borderWidth: 1,
  },
  lottie: {
    width: 168,
    height: 168,
    alignSelf: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  message: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  actions: {
    marginTop: 20,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    flexWrap: 'wrap',
  },
  btn: {
    borderRadius: 999,
    paddingVertical: 12,
    paddingHorizontal: 20,
    minWidth: 100,
    alignItems: 'center',
  },
  later: {
    borderWidth: 1,
  },
  laterText: {
    fontWeight: '700',
    fontSize: 15,
  },
  update: {},
  updateText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
});
