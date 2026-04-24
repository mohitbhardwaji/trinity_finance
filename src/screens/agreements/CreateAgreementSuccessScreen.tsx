import React, { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CommonActions, RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LottieView from 'lottie-react-native';
import type { AgreementFlowParamList } from '../../navigation/AgreementFlowParamList';
import { useSharedStyles, useTheme } from '../../theme';

const AUTO_DISMISS_MS = 2600;

export function CreateAgreementSuccessScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AgreementFlowParamList>>();
  const route = useRoute<RouteProp<AgreementFlowParamList, 'CreateAgreementSuccess'>>();
  const { colors } = useTheme();
  const sharedStyles = useSharedStyles();

  const title = route.params?.title?.trim() || 'Agreement created';
  const message = route.params?.message?.trim() || 'Your agreement is saved successfully.';

  const styles = useMemo(
    () =>
      StyleSheet.create({
        root: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 28 },
        animation: { width: 210, height: 210, marginBottom: 10 },
        title: { fontSize: 24, fontWeight: '800', color: colors.text, textAlign: 'center' },
        message: { marginTop: 10, fontSize: 15, lineHeight: 22, textAlign: 'center', color: colors.mutedText },
        btn: {
          marginTop: 24,
          minWidth: 190,
          paddingVertical: 14,
          paddingHorizontal: 24,
          borderRadius: 14,
          backgroundColor: colors.primary,
          alignItems: 'center',
        },
        btnText: { fontSize: 16, fontWeight: '700', color: colors.white },
      }),
    [colors],
  );

  const goToAgreements = () => {
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{ name: 'AgreementsList' }],
      }),
    );
  };

  useEffect(() => {
    const t = setTimeout(goToAgreements, AUTO_DISMISS_MS);
    return () => clearTimeout(t);
  }, []);

  return (
    <SafeAreaView style={[sharedStyles.screen, styles.root]} edges={['top', 'right', 'bottom', 'left']}>
      <LottieView source={require('../../assets/lottie/moneyTransfer.json')} autoPlay loop style={styles.animation} />
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      <Pressable style={({ pressed }) => [styles.btn, pressed && { opacity: 0.9 }]} onPress={goToAgreements}>
        <Text style={styles.btnText}>Done</Text>
      </Pressable>
    </SafeAreaView>
  );
}
