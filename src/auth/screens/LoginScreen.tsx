import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useAppDispatch } from '../../store/hooks';
import { setAuthSession } from '../../store/agreementsSlice';
import type { AppColors } from '../../theme/colors';
import { useTheme } from '../../theme';
import { getUser, sendOtp, verifyOtp } from '../api';
import { useErrorToast } from '../../components/ErrorToastProvider';
import { LegalDocumentModal } from '../../components/LegalDocumentModal';
import type { LegalKind } from '../../legal/legalContent';

const LOGO = require('../../assets/RClogo.webp');

function toPersona(role: 'lender' | 'borrower'): 'Lender' | 'Borrower' {
  return role === 'lender' ? 'Lender' : 'Borrower';
}

function cleanDigits(value: string): string {
  return value.replace(/\D/g, '').slice(0, 10);
}

function makeLoginStyles(colors: AppColors) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: '#EEF2FF',
    },
    scrollContent: {
      padding: 20,
      paddingTop: 24,
      paddingBottom: 32,
      gap: 16,
    },
    orb: {
      position: 'absolute',
      borderRadius: 999,
    },
    orbTop: {
      width: 210,
      height: 210,
      top: -70,
      right: -60,
      backgroundColor: 'rgba(124,58,237,0.14)',
    },
    orbMid: {
      width: 150,
      height: 150,
      top: 220,
      left: -50,
      backgroundColor: 'rgba(61,90,254,0.11)',
    },
    orbBottom: {
      width: 180,
      height: 180,
      bottom: -60,
      right: -70,
      backgroundColor: 'rgba(45,212,191,0.12)',
    },
    hero: {
      backgroundColor: colors.white,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      padding: 20,
      alignItems: 'center',
      shadowColor: colors.cardShadow,
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.15,
      shadowRadius: 18,
      elevation: 7,
    },
    heroBadge: {
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      borderRadius: 999,
      backgroundColor: colors.primarySoft,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      paddingHorizontal: 10,
      paddingVertical: 5,
      marginBottom: 8,
    },
    heroBadgeText: {
      color: colors.primary,
      fontSize: 11,
      fontWeight: '700',
    },
    logo: {
      width: 220,
      height: 84,
      marginBottom: 2,
    },
    title: {
      color: colors.text,
      fontSize: 27,
      fontWeight: '800',
      letterSpacing: -0.4,
    },
    subtitle: {
      marginTop: 7,
      color: colors.mutedText,
      textAlign: 'center',
      lineHeight: 20,
      fontSize: 13,
      maxWidth: 280,
    },
    chipRow: {
      flexDirection: 'row',
      gap: 8,
      marginTop: 12,
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: colors.white,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipText: {
      fontSize: 11,
      color: colors.text,
      fontWeight: '700',
    },
    card: {
      backgroundColor: colors.white,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      padding: 18,
      shadowColor: colors.cardShadow,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.12,
      shadowRadius: 16,
      elevation: 5,
    },
    cardTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '800',
      letterSpacing: -0.2,
    },
    inputLabel: {
      color: colors.text,
      fontWeight: '700',
      fontSize: 12,
      marginBottom: 6,
    },
    topGap: {
      marginTop: 12,
    },
    inputRow: {
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      borderRadius: 14,
      paddingHorizontal: 12,
      minHeight: 50,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: '#F8FAFF',
    },
    input: {
      flex: 1,
      color: colors.text,
      fontSize: 15,
      paddingVertical: 10,
    },
    countryCode: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '700',
      paddingRight: 8,
      marginRight: 2,
      borderRightWidth: 1,
      borderRightColor: colors.primaryBorder,
    },
    helper: {
      marginTop: 6,
      color: colors.primaryMuted,
      fontSize: 12,
    },
    actionRow: {
      marginTop: 16,
      flexDirection: 'row',
      gap: 10,
    },
    primaryBtn: {
      marginTop: 16,
      backgroundColor: colors.primary,
      borderRadius: 14,
      minHeight: 50,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.28,
      shadowRadius: 10,
      elevation: 5,
    },
    verifyBtn: {
      marginTop: 0,
      flex: 1,
    },
    primaryBtnText: {
      color: colors.white,
      fontWeight: '700',
      fontSize: 15,
    },
    secondaryBtn: {
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      backgroundColor: '#F8FAFF',
      borderRadius: 14,
      minHeight: 50,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
    },
    secondaryBtnText: {
      color: colors.primary,
      fontWeight: '700',
      fontSize: 15,
    },
    btnDisabled: {
      opacity: 0.6,
    },
    btnPressed: {
      opacity: 0.9,
    },
    legalWrap: {
      alignItems: 'center',
      paddingHorizontal: 8,
      marginTop: 4,
    },
    legalText: {
      textAlign: 'center',
      fontSize: 12,
      lineHeight: 18,
      color: colors.mutedText,
      fontWeight: '500',
    },
    legalLink: {
      color: colors.primary,
      fontWeight: '700',
      textDecorationLine: 'underline',
    },
  });
}

export function LoginScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => makeLoginStyles(colors), [colors]);
  const dispatch = useAppDispatch();
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpSentForPhone, setOtpSentForPhone] = useState('');
  const [loadingSend, setLoadingSend] = useState(false);
  const [loadingVerify, setLoadingVerify] = useState(false);
  const [legalModal, setLegalModal] = useState<LegalKind | null>(null);
  const { showErrorToast, showSuccessToast } = useErrorToast();

  const canSendOtp = useMemo(() => cleanDigits(phone).length >= 10, [phone]);
  const canVerify = useMemo(
    () => otpSent && cleanDigits(phone).length >= 10 && otp.trim().length >= 4,
    [otpSent, phone, otp],
  );

  useEffect(() => {
    const normalized = cleanDigits(phone);
    if (otpSent && otpSentForPhone && normalized !== otpSentForPhone) {
      setOtpSent(false);
      setOtp('');
    }
  }, [phone, otpSent, otpSentForPhone]);

  const handleSendOtp = async () => {
    if (!canSendOtp || loadingSend) return;
    setLoadingSend(true);
    try {
      const normalized = cleanDigits(phone);
      await sendOtp(phone);
      setOtpSent(true);
      setOtpSentForPhone(normalized);
      showSuccessToast('OTP sent successfully');
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Failed to send OTP');
    } finally {
      setLoadingSend(false);
    }
  };

  const handleVerify = async () => {
    if (!canVerify || loadingVerify) return;
    setLoadingVerify(true);
    try {
      const verified = await verifyOtp(phone, otp);
      const profile = await getUser(verified.access_token);
      dispatch(
        setAuthSession({
          userId: profile.id,
          persona: toPersona(profile.role),
          backendRole: profile.backend_role,
          accessToken: verified.access_token,
          refreshToken: verified.refresh_token,
          phone: profile.phone_auth ?? verified.user?.phone ?? cleanDigits(phone),
          onboardingCompleted: profile.onboarding_completed,
          isVerified: profile.is_verified,
          fullName: profile.name ?? undefined,
          email: profile.email ?? undefined,
          address: {
            home: profile.address.home ?? undefined,
            street: profile.address.street ?? undefined,
            landmark: profile.address.landmark ?? undefined,
            city: profile.address.city ?? undefined,
            state: profile.address.state ?? undefined,
            pincode: profile.address.pincode ?? undefined,
          },
        }),
      );
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'OTP verification failed');
    } finally {
      setLoadingVerify(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === 'ios' ? Math.max(insets.top, 12) + 8 : 0}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(32, insets.bottom + 24) },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.orb, styles.orbTop]} />
          <View style={[styles.orb, styles.orbMid]} />
          <View style={[styles.orb, styles.orbBottom]} />

          <View style={styles.hero}>
            <View style={styles.heroBadge}>
              <Ionicons name="shield-checkmark" size={14} color={colors.primary} />
              <Text style={styles.heroBadgeText}>Secure access</Text>
            </View>
            <Image source={LOGO} style={styles.logo} resizeMode="contain" />
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.subtitle}>
              Sign in with one-time password to access your lender or borrower workspace.
            </Text>
            <View style={styles.chipRow}>
              <View style={styles.chip}>
                <Ionicons name="flash-outline" size={13} color={colors.primary} />
                <Text style={styles.chipText}>Instant OTP</Text>
              </View>
              <View style={styles.chip}>
                <Ionicons name="lock-closed-outline" size={13} color={colors.primary} />
                <Text style={styles.chipText}>Bank-grade</Text>
              </View>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Mobile verification</Text>
            <Text style={styles.inputLabel}>Phone number</Text>
            <View style={styles.inputRow}>
              <Ionicons name="call-outline" size={18} color={colors.mutedText} />
              <Text style={styles.countryCode}>+91</Text>
              <TextInput
                value={phone}
                onChangeText={setPhone}
                style={styles.input}
                keyboardType="number-pad"
                placeholder="Enter 10-digit mobile number"
                placeholderTextColor={colors.mutedText}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={10}
              />
            </View>
            <Text style={styles.helper}>OTP will be sent to +91 {phone || 'XXXXXXXXXX'}</Text>

            {otpSent ? (
              <>
                <Text style={[styles.inputLabel, styles.topGap]}>OTP</Text>
                <View style={styles.inputRow}>
                  <Ionicons name="key-outline" size={18} color={colors.mutedText} />
                  <TextInput
                    value={otp}
                    onChangeText={setOtp}
                    style={styles.input}
                    keyboardType="number-pad"
                    placeholder="6-digit OTP"
                    placeholderTextColor={colors.mutedText}
                    maxLength={6}
                  />
                </View>
              </>
            ) : null}

            {!otpSent ? (
              <Pressable
                onPress={handleSendOtp}
                disabled={!canSendOtp || loadingSend}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  (!canSendOtp || loadingSend) && styles.btnDisabled,
                  pressed && styles.btnPressed,
                ]}
              >
                {loadingSend ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.primaryBtnText}>Send OTP</Text>
                )}
              </Pressable>
            ) : (
              <View style={styles.actionRow}>
                <Pressable
                  onPress={handleSendOtp}
                  disabled={loadingSend}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    loadingSend && styles.btnDisabled,
                    pressed && styles.btnPressed,
                  ]}
                >
                  {loadingSend ? (
                    <ActivityIndicator color={colors.primary} />
                  ) : (
                    <Text style={styles.secondaryBtnText}>Resend</Text>
                  )}
                </Pressable>
                <Pressable
                  onPress={handleVerify}
                  disabled={!canVerify || loadingVerify}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    styles.verifyBtn,
                    (!canVerify || loadingVerify) && styles.btnDisabled,
                    pressed && styles.btnPressed,
                  ]}
                >
                  {loadingVerify ? (
                    <ActivityIndicator color={colors.white} />
                  ) : (
                    <Text style={styles.primaryBtnText}>Verify OTP</Text>
                  )}
                </Pressable>
              </View>
            )}
          </View>

          <View style={styles.legalWrap}>
            <Text style={styles.legalText}>
              By continuing, you agree to our{' '}
              <Text
                style={styles.legalLink}
                onPress={() => setLegalModal('terms')}
                accessibilityRole="link"
              >
                Terms & Conditions
              </Text>{' '}
              and{' '}
              <Text
                style={styles.legalLink}
                onPress={() => setLegalModal('privacy')}
                accessibilityRole="link"
              >
                Privacy Policy
              </Text>
              .
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <LegalDocumentModal
        visible={legalModal !== null}
        kind={legalModal ?? 'terms'}
        onClose={() => setLegalModal(null)}
      />
    </SafeAreaView>
  );
}
