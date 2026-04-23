import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { AgreementFlowParamList } from '../../navigation/AgreementFlowParamList';
import { useSharedStyles, useTheme } from '../../theme';
import type { AppColors } from '../../theme/colors';
import { formatInr } from '../../utils/currency';
import { settleLoanWithRefresh } from '../../auth/api';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { setAuthTokens } from '../../store/agreementsSlice';
import { useErrorToast } from '../../components/ErrorToastProvider';

const CLOSE_CONFIRM_PHRASE = 'close loan';

type LoanClosingRoute = RouteProp<AgreementFlowParamList, 'LoanClosing'>;
type LoanClosingNav = NativeStackNavigationProp<AgreementFlowParamList, 'LoanClosing'>;

function makeStyles(colors: AppColors) {
  return StyleSheet.create({
    content: { paddingTop: 10, paddingBottom: 28, gap: 14 },
    heroCard: {
      backgroundColor: colors.white,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      gap: 8,
    },
    heroTitle: { fontSize: 20, fontWeight: '800', color: colors.text },
    heroSub: { fontSize: 13, color: colors.mutedText, lineHeight: 19 },
    statRow: { flexDirection: 'row', gap: 10 },
    statCard: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 10,
    },
    statLabel: { fontSize: 10, color: colors.mutedText, textTransform: 'uppercase', fontWeight: '700' },
    statValue: { marginTop: 4, fontSize: 14, fontWeight: '800', color: colors.text },
    warnCard: {
      backgroundColor: colors.warningSoft,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.warningText,
      padding: 14,
      gap: 10,
    },
    warnHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    warnTitle: { fontSize: 14, fontWeight: '800', color: colors.warningText },
    point: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
    pointDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.warningText, marginTop: 6 },
    pointText: { flex: 1, fontSize: 12, color: colors.text, lineHeight: 18 },
    confirmCard: {
      backgroundColor: colors.white,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      gap: 10,
    },
    confirmTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
    confirmHelp: { fontSize: 12, color: colors.mutedText, lineHeight: 18 },
    phrase: { fontWeight: '800', color: colors.primary },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 11,
      fontSize: 15,
      color: colors.text,
      backgroundColor: colors.surface,
    },
    actionRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
    cancelBtn: {
      flex: 1,
      paddingVertical: 13,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      backgroundColor: colors.white,
    },
    cancelText: { fontSize: 14, fontWeight: '700', color: colors.text },
    closeBtn: {
      flex: 1.4,
      paddingVertical: 13,
      borderRadius: 12,
      alignItems: 'center',
      backgroundColor: colors.pistaDeep,
      minHeight: 48,
      justifyContent: 'center',
    },
    closeBtnDisabled: { backgroundColor: colors.border },
    closeText: { fontSize: 14, fontWeight: '800', color: colors.white },
    closeTextDisabled: { color: colors.mutedText },
    successWrap: { alignItems: 'center', justifyContent: 'center', paddingVertical: 24, gap: 12 },
    successIcon: {
      width: 72,
      height: 72,
      borderRadius: 36,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.pistaSoft,
      borderWidth: 1,
      borderColor: colors.pistaDeep,
    },
    successTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
    successSub: { fontSize: 13, color: colors.mutedText },
  });
}

export function LoanClosingScreen() {
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const route = useRoute<LoanClosingRoute>();
  const navigation = useNavigation<LoanClosingNav>();
  const dispatch = useAppDispatch();
  const { showErrorToast } = useErrorToast();
  const { auth } = useAppSelector(s => s);
  const { agreementId, borrowerName, outstandingAmount, pendingInstallments } = route.params;
  const [confirmInput, setConfirmInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const successScale = useRef(new Animated.Value(0.8)).current;
  const successOpacity = useRef(new Animated.Value(0)).current;

  const canSubmit = confirmInput.trim().toLowerCase() === CLOSE_CONFIRM_PHRASE && !saving;

  useEffect(() => {
    if (!done) return;
    Animated.parallel([
      Animated.timing(successOpacity, {
        toValue: 1,
        duration: 280,
        useNativeDriver: true,
      }),
      Animated.spring(successScale, {
        toValue: 1,
        friction: 6,
        tension: 80,
        useNativeDriver: true,
      }),
    ]).start();
  }, [done, successOpacity, successScale]);

  const submitClose = async () => {
    if (!canSubmit || !auth.accessToken || !auth.refreshToken) return;
    setSaving(true);
    try {
      const result = await settleLoanWithRefresh(
        { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
        { loan_id: agreementId },
      );
      dispatch(setAuthTokens(result.session));
      setDone(true);
      setTimeout(() => {
        navigation.replace('AgreementDetail', { agreementId });
      }, 1200);
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Could not close this loan');
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView
        style={sharedStyles.screen}
        contentContainerStyle={[sharedStyles.listContent, styles.content]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {done ? (
          <View style={styles.heroCard}>
            <Animated.View style={[styles.successWrap, { opacity: successOpacity }]}>
              <Animated.View style={[styles.successIcon, { transform: [{ scale: successScale }] }]}>
                <Ionicons name="checkmark" size={38} color={colors.pistaDeep} />
              </Animated.View>
              <Text style={styles.successTitle}>Loan settled successfully</Text>
              <Text style={styles.successSub}>Taking you back to agreement details...</Text>
            </Animated.View>
          </View>
        ) : (
          <>
            <View style={styles.heroCard}>
              <Text style={styles.heroTitle}>Close this loan?</Text>
              <Text style={styles.heroSub}>
                You are about to settle {borrowerName}&apos;s loan. This action is final and marks the agreement as
                closed.
              </Text>
              <View style={styles.statRow}>
                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>Outstanding</Text>
                  <Text style={styles.statValue}>{formatInr(outstandingAmount)}</Text>
                </View>
                <View style={styles.statCard}>
                  <Text style={styles.statLabel}>Pending installments</Text>
                  <Text style={styles.statValue}>{pendingInstallments}</Text>
                </View>
              </View>
            </View>

            <View style={styles.warnCard}>
              <View style={styles.warnHead}>
                <Ionicons name="warning-outline" size={18} color={colors.warningText} />
                <Text style={styles.warnTitle}>Important warnings</Text>
              </View>
              <View style={styles.point}>
                <View style={styles.pointDot} />
                <Text style={styles.pointText}>
                  If installments are still pending, they will be force-settled when you close this loan.
                </Text>
              </View>
              <View style={styles.point}>
                <View style={styles.pointDot} />
                <Text style={styles.pointText}>
                  You cannot revert this loan from closed state back to active once submitted.
                </Text>
              </View>
              <View style={styles.point}>
                <View style={styles.pointDot} />
                <Text style={styles.pointText}>Do this only after reconciling dues and borrower communication.</Text>
              </View>
            </View>

            <View style={styles.confirmCard}>
              <Text style={styles.confirmTitle}>Confirm settlement</Text>
              <Text style={styles.confirmHelp}>
                Type <Text style={styles.phrase}>{CLOSE_CONFIRM_PHRASE}</Text> to enable final close.
              </Text>
              <TextInput
                style={styles.input}
                value={confirmInput}
                onChangeText={setConfirmInput}
                placeholder={CLOSE_CONFIRM_PHRASE}
                placeholderTextColor={colors.mutedText}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <View style={styles.actionRow}>
                <Pressable style={styles.cancelBtn} onPress={() => navigation.goBack()} disabled={saving}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </Pressable>
                <Pressable
                  style={[styles.closeBtn, !canSubmit && styles.closeBtnDisabled]}
                  onPress={() => void submitClose()}
                  disabled={!canSubmit}
                >
                  {saving ? (
                    <ActivityIndicator color={colors.white} />
                  ) : (
                    <Text style={[styles.closeText, !canSubmit && styles.closeTextDisabled]}>Close and settle</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
