import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { AppColors } from '../../theme/colors';
import { useSharedStyles, useTheme } from '../../theme';
import type { MainAppStackParamList } from '../../navigation/types';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { setAuthTokens } from '../../store/agreementsSlice';
import { verifyPendingPlatformUserWithRefresh, type PlatformUserRow } from '../../auth/api';
import { useErrorToast } from '../../components/ErrorToastProvider';
import { buildAppRefreshControl } from '../../components/AppRefreshControl';
import { RefreshableScrollView } from '../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';

function makePendingUserDetailStyles(colors: AppColors) {
  return StyleSheet.create({
    content: { padding: 20, paddingBottom: 40 },
    heroCard: {
      borderRadius: 18,
      padding: 20,
      marginBottom: 20,
      backgroundColor: colors.white,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
      position: 'relative',
    },
    orb: { position: 'absolute', borderRadius: 999, opacity: 0.25 },
    orbA: { width: 100, height: 100, top: -30, right: -20, backgroundColor: colors.warningSoft },
    orbB: { width: 80, height: 80, bottom: -20, left: -10, backgroundColor: colors.primarySoft },
    badge: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 999,
      backgroundColor: colors.pendingSoft,
      marginBottom: 12,
    },
    badgeText: { fontSize: 12, fontWeight: '800', color: colors.warningText },
    heroName: { fontSize: 24, fontWeight: '800', color: colors.text, letterSpacing: -0.4 },
    heroId: { marginTop: 6, fontSize: 12, color: colors.mutedText, fontWeight: '600' },
    section: { marginBottom: 18 },
    sectionTitle: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.mutedText,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      marginBottom: 8,
      marginLeft: 4,
    },
    sectionCard: {
      backgroundColor: colors.white,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 4,
      shadowColor: colors.cardShadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2,
    },
    row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
    rowIcon: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
    },
    rowLabel: { fontSize: 11, fontWeight: '800', color: colors.mutedText, textTransform: 'uppercase' },
    rowValue: { marginTop: 4, fontSize: 15, fontWeight: '700', color: colors.text, lineHeight: 21 },
    hairline: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.border,
      marginLeft: 58,
    },
    boolRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 12,
      paddingHorizontal: 14,
    },
    boolLabel: { fontSize: 15, fontWeight: '700', color: colors.text },
    boolPill: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999 },
    boolPillOn: { backgroundColor: colors.successSoft },
    boolPillOff: { backgroundColor: colors.surface },
    boolPillText: { fontSize: 12, fontWeight: '800' },
    boolPillTextOn: { color: colors.successDeep },
    boolPillTextOff: { color: colors.mutedText },
    addrText: { fontSize: 15, fontWeight: '600', color: colors.text, lineHeight: 22 },
    addrGap: { marginTop: 10 },
    addrMuted: { fontSize: 14, color: colors.mutedText, fontStyle: 'italic', padding: 14 },
    verifyBtn: {
      marginTop: 8,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      paddingVertical: 16,
      borderRadius: 14,
      backgroundColor: colors.pistaDeep,
    },
    verifyBtnPressed: { opacity: 0.92 },
    verifyBtnDisabled: { backgroundColor: colors.mutedText, opacity: 0.55 },
    verifyBtnText: { fontSize: 16, fontWeight: '800', color: colors.white },
    footNote: {
      marginTop: 14,
      fontSize: 12,
      color: colors.mutedText,
      lineHeight: 18,
      textAlign: 'center',
      paddingHorizontal: 8,
    },
  });
}

type PendingUserDetailStyles = ReturnType<typeof makePendingUserDetailStyles>;

function formatJoined(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso || '—';
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatPhoneDisplay(phone: string): string {
  const t = phone.replace(/\D/g, '');
  if (t.length === 10) return `+91 ${t}`;
  if (t.length === 12 && t.startsWith('91')) return `+${t.slice(0, 2)} ${t.slice(2)}`;
  if (phone.startsWith('+')) return phone;
  return phone;
}

function DetailSection({
  title,
  children,
  styles,
}: {
  title: string;
  children: React.ReactNode;
  styles: PendingUserDetailStyles;
}) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionCard}>{children}</View>
    </View>
  );
}

function Row({
  label,
  value,
  icon,
  styles,
  colors,
}: {
  label: string;
  value: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  styles: PendingUserDetailStyles;
  colors: AppColors;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={16} color={colors.primary} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>
    </View>
  );
}

function BoolLine({ label, on, styles }: { label: string; on: boolean; styles: PendingUserDetailStyles }) {
  return (
    <View style={styles.boolRow}>
      <Text style={styles.boolLabel}>{label}</Text>
      <View style={[styles.boolPill, on ? styles.boolPillOn : styles.boolPillOff]}>
        <Text style={[styles.boolPillText, on ? styles.boolPillTextOn : styles.boolPillTextOff]}>
          {on ? 'Yes' : 'No'}
        </Text>
      </View>
    </View>
  );
}

export function PendingUserDetailScreen() {
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const styles = useMemo(() => makePendingUserDetailStyles(colors), [colors]);
  const route = useRoute<RouteProp<MainAppStackParamList, 'PendingUserDetail'>>();
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const { showErrorToast, showSuccessToast } = useErrorToast();
  const { auth } = useAppSelector(s => s);
  const { user: initialUser } = route.params;
  const [verifying, setVerifying] = useState(false);

  const user: PlatformUserRow = initialUser;
  const displayName = user.name?.trim() || '—';

  const addressLines = user.address
    ? [
        [user.address.home, user.address.street].filter(Boolean).join(', ') || null,
        [user.address.landmark, user.address.city, user.address.state, user.address.pincode]
          .filter(Boolean)
          .join(', ') || null,
      ].filter(Boolean)
    : [];

  const onVerify = async () => {
    if (!auth.accessToken || !auth.refreshToken) {
      showErrorToast('Please sign in again');
      return;
    }
    setVerifying(true);
    try {
      const next = await verifyPendingPlatformUserWithRefresh(
        { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
        user.id,
      );
      dispatch(setAuthTokens({ accessToken: next.accessToken, refreshToken: next.refreshToken }));
      showSuccessToast('User verified');
      navigation.goBack();
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Verification failed');
    } finally {
      setVerifying(false);
    }
  };

  const noopRefresh = useCallback(async () => {}, []);
  const { refreshing, onRefresh } = usePullToRefresh(noopRefresh);

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <RefreshableScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
      >
        <View style={styles.heroCard}>
          <View style={[styles.orb, styles.orbA]} />
          <View style={[styles.orb, styles.orbB]} />
          <View style={styles.badge}>
            <Ionicons name="hourglass-outline" size={18} color={colors.warningText} />
            <Text style={styles.badgeText}>Awaiting verification</Text>
          </View>
          <Text style={styles.heroName}>{displayName}</Text>
          <Text style={styles.heroId} numberOfLines={1}>
            ID {user.id}
          </Text>
        </View>

        <DetailSection title="Profile" styles={styles}>
          <Row label="Full name" value={displayName} icon="person-outline" styles={styles} colors={colors} />
          <View style={styles.hairline} />
          <Row
            label="Phone"
            value={formatPhoneDisplay(user.phone)}
            icon="call-outline"
            styles={styles}
            colors={colors}
          />
          <View style={styles.hairline} />
          <Row
            label="Role"
            value={user.role === 'admin' ? 'Admin' : 'Borrower'}
            icon="shield-outline"
            styles={styles}
            colors={colors}
          />
          <View style={styles.hairline} />
          <Row
            label="Registered"
            value={formatJoined(user.created_at)}
            icon="calendar-outline"
            styles={styles}
            colors={colors}
          />
        </DetailSection>

        <DetailSection title="Status" styles={styles}>
          <BoolLine label="Verified" on={user.is_verified} styles={styles} />
          <View style={styles.hairline} />
          <BoolLine label="Onboarding completed" on={user.onboarding_completed} styles={styles} />
          <View style={styles.hairline} />
          <BoolLine label="Has active loan" on={user.has_active_loan} styles={styles} />
        </DetailSection>

        <DetailSection title="Address" styles={styles}>
          {addressLines.length > 0 ? (
            addressLines.map((line, i) => (
              <View key={`addr-${i}`} style={i > 0 ? styles.addrGap : undefined}>
                <Text style={styles.addrText}>{line}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.addrMuted}>No address on file yet.</Text>
          )}
        </DetailSection>

        <Pressable
          onPress={onVerify}
          disabled={verifying || user.is_verified}
          style={({ pressed }) => [
            styles.verifyBtn,
            (verifying || user.is_verified) && styles.verifyBtnDisabled,
            pressed && !verifying && !user.is_verified && styles.verifyBtnPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Verify user"
        >
          {verifying ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={22} color={colors.white} />
              <Text style={styles.verifyBtnText}>{user.is_verified ? 'Already verified' : 'Verify user'}</Text>
            </>
          )}
        </Pressable>
        <Text style={styles.footNote}>
          Verifying confirms this account for platform access. This action may require admin privileges on the
          server.
        </Text>
      </RefreshableScrollView>
    </SafeAreaView>
  );
}
