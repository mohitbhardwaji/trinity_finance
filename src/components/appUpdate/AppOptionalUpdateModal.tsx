import React from 'react';
import { ActivityIndicator, Modal, Pressable, Text, View } from 'react-native';
import LottieView from 'lottie-react-native';
import { useTheme } from '../../theme';
import { appUpdateStyles as styles } from './appUpdateStyles';

const UPDATE_ANIMATION = require('../../assets/lottie/updateApp.json');

type Props = {
  visible: boolean;
  title: string;
  message: string;
  onLater: () => void;
  onUpdate: () => void;
  laterLabel?: string;
  updateLabel?: string;
  busy?: boolean;
};

export function AppOptionalUpdateModal({
  visible,
  title,
  message,
  onLater,
  onUpdate,
  laterLabel = 'Later',
  updateLabel = 'Update',
  busy = false,
}: Props) {
  const { colors } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onLater}>
      <View style={styles.modalBackdrop}>
        <View style={[styles.modalCard, { backgroundColor: colors.white }]}>
          <LottieView source={UPDATE_ANIMATION} autoPlay loop style={styles.modalAnimation} />
          <Text style={[styles.modalTitle, { color: colors.text }]}>{title}</Text>
          <Text style={[styles.modalMessage, { color: colors.mutedText }]}>{message}</Text>
          <View style={styles.modalActions}>
            <Pressable
              style={[styles.modalActionButton, styles.modalLaterButton]}
              onPress={onLater}
              disabled={busy}
            >
              <Text style={styles.modalLaterText}>{laterLabel}</Text>
            </Pressable>
            <Pressable
              style={[styles.modalActionButton, styles.modalUpdateButton, busy && styles.gateButtonDisabled]}
              onPress={onUpdate}
              disabled={busy}
            >
              {busy ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.modalUpdateText}>{updateLabel}</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
