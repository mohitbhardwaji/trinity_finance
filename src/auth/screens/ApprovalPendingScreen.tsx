import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import LottieView from 'lottie-react-native';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import type { AppColors } from '../../theme/colors';
import { useTheme } from '../../theme';
import { getUserWithRefresh, verifyPendingPlatformUserWithRefresh } from '../api';
import { mapUserProfileToAuthStatus } from '../mapUserProfileToAuthStatus';
import { logout, setAuthProfileStatus, setAuthTokens } from '../../store/agreementsSlice';
import { useErrorToast } from '../../components/ErrorToastProvider';

const WAITING_ANIMATION = require('../../assets/lottie/waiting.json');

export function ApprovalPendingScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeApprovalPendingStyles(colors), [colors]);
  const dispatch = useAppDispatch();
  const { accessToken, refreshToken, phone, persona, onboardingCompleted } = useAppSelector(s => s.auth);
  const { showErrorToast, showSuccessToast } = useErrorToast();
  const [checking, setChecking] = useState(false);

  const handleRefresh = async () => {
    if (!accessToken || checking) return;
    if (!onboardingCompleted) {
      showErrorToast('Finish onboarding first. Verification is available only after your profile is complete.');
      return;
    }
    setChecking(true);
    try {
      let session = { accessToken, refreshToken: refreshToken ?? '' };

      const synced = await getUserWithRefresh(session);
      session = synced.session;
      dispatch(
        setAuthTokens({
          accessToken: synced.session.accessToken,
          refreshToken: synced.session.refreshToken,
        }),
      );
      dispatch(setAuthProfileStatus(mapUserProfileToAuthStatus(synced.profile)));

      if (!synced.profile.onboarding_completed) {
        showErrorToast('Finish onboarding first. Verification is available only after your profile is complete.');
        return;
      }
      if (synced.profile.is_verified && synced.profile.onboarding_completed) {
        showSuccessToast('Account approved successfully');
        return;
      }

      const afterVerify = await verifyPendingPlatformUserWithRefresh(session, synced.profile.id);
      dispatch(
        setAuthTokens({
          accessToken: afterVerify.accessToken,
          refreshToken: afterVerify.refreshToken,
        }),
      );

      const result = await getUserWithRefresh({
        accessToken: afterVerify.accessToken,
        refreshToken: afterVerify.refreshToken,
      });
      dispatch(
        setAuthTokens({
          accessToken: result.session.accessToken,
          refreshToken: result.session.refreshToken,
        }),
      );
      if (result.profile.is_verified && result.profile.onboarding_completed) {
        showSuccessToast('Account approved successfully');
      }
      dispatch(setAuthProfileStatus(mapUserProfileToAuthStatus(result.profile)));
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Unable to refresh status. Please try again.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <View style={[styles.orb, styles.orbTop]} />
      <View style={[styles.orb, styles.orbBottom]} />
      <View style={styles.card}>
        <View style={styles.badge}>
          <Ionicons name="shield-checkmark" size={14} color={colors.primary} />
          <Text style={styles.badgeText}>Verification queue</Text>
        </View>

        <View style={styles.lottieWrap}>
          <LottieView source={WAITING_ANIMATION} autoPlay loop style={styles.lottie} />
        </View>

        <Text style={styles.title}>Verification in progress</Text>
        <Text style={styles.sub}>
          We have received your {persona === 'Lender' ? 'lender' : 'borrower'} profile. Our team is reviewing your
          details before enabling account access.
        </Text>
        <View style={styles.metaRow}>
          <Ionicons name="call-outline" size={14} color={colors.primaryMuted} />
          <Text style={styles.phone}>{phone ? `+${phone}` : 'Number unavailable'}</Text>
        </View>
        <View style={styles.tipCard}>
          <Ionicons name="time-outline" size={15} color={colors.primary} />
          <Text style={styles.tipText}>Approvals are usually completed within a few minutes.</Text>
        </View>

        <Pressable
          style={({ pressed }) => [styles.primaryBtn, checking && styles.disabled, pressed && styles.pressed]}
          onPress={handleRefresh}
          disabled={checking}
        >
          {checking ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.primaryText}>Check approval status</Text>
          )}
        </Pressable>

        <Pressable
          style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
          onPress={() => dispatch(logout())}
        >
          <Text style={styles.secondaryText}>Logout</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function makeApprovalPendingStyles(colors: AppColors) {
  return StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: 'center',
    padding: 16,
  },
  orb: {
    position: 'absolute',
    borderRadius: 999,
  },
  orbTop: {
    width: 220,
    height: 220,
    top: -90,
    right: -70,
    backgroundColor: 'rgba(124,58,237,0.13)',
  },
  orbBottom: {
    width: 180,
    height: 180,
    left: -70,
    bottom: -60,
    backgroundColor: 'rgba(61,90,254,0.1)',
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    padding: 18,
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.13,
    shadowRadius: 18,
    elevation: 6,
  },
  badge: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeText: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  lottieWrap: {
    alignSelf: 'center',
    width: 180,
    height: 180,
    marginTop: 8,
    marginBottom: 4,
  },
  lottie: {
    width: '100%',
    height: '100%',
  },
  title: {
    textAlign: 'center',
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sub: {
    marginTop: 9,
    textAlign: 'center',
    color: colors.mutedText,
    lineHeight: 20,
    fontSize: 13,
  },
  metaRow: {
    marginTop: 10,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  phone: {
    color: colors.primaryMuted,
    fontSize: 13,
    fontWeight: '700',
  },
  tipCard: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: 12,
    backgroundColor: colors.surface,
    paddingHorizontal: 10,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  tipText: {
    flex: 1,
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  primaryBtn: {
    marginTop: 16,
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 10,
    elevation: 4,
  },
  primaryText: { color: colors.white, fontWeight: '700', fontSize: 15 },
  secondaryBtn: {
    marginTop: 10,
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { color: colors.primary, fontWeight: '700', fontSize: 15 },
  disabled: { opacity: 0.65 },
  pressed: { opacity: 0.88 },
  });
}
