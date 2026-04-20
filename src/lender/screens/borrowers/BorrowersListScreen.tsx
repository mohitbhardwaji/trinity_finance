import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { setAuthTokens, setBorrowerFlag, setBorrowerTrustLevel } from '../../../store/agreementsSlice';
import type { LenderBorrowersStackParamList } from '../../navigation/types';
import type { AppColors } from '../../../theme/colors';
import { useSharedStyles, useTheme } from '../../../theme';
import { formatCompactInr, initials } from '../../../utils/currency';
import { TRUST_LEVEL_COLORS } from '../../../utils/borrowerTrust';
import { useErrorToast } from '../../../components/ErrorToastProvider';
import { SkeletonBlock } from '../../../components/SkeletonBlock';
import { buildAppRefreshControl } from '../../../components/AppRefreshControl';
import { RefreshableScrollView } from '../../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../../hooks/usePullToRefresh';
import { getBorrowerListWithRefresh, rateBorrowerWithRefresh } from '../../../auth/api';
import type { BorrowerTrustLevel } from '../../../types';
import type { BorrowerListSummary } from '../../../auth/api';

type Nav = NativeStackNavigationProp<LenderBorrowersStackParamList, 'BorrowersList'>;

type BorrowerAggregate = {
  id: string;
  name: string;
  phone: string;
  serverFlagged: boolean;
  /** 1–5 from API / after save; null if not rated yet. */
  serverRating: number | null;
  total: number;
  active: number;
  closed: number;
  overdue: number;
  totalPrincipal: number;
  totalReceived: number;
  duesPending: number;
};

function formatBorrowerPhone(raw: string | null | undefined): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2)}`;
  }
  if (digits.length === 10) {
    return `+91 ${digits}`;
  }
  if (!digits) return '';
  return `+${digits}`;
}

function TrustStarRow({ count, accentColor, mutedColor }: { count: number; accentColor: string; mutedColor: string }) {
  const n = Math.max(0, Math.min(5, Math.round(count)));
  return (
    <View style={fiveStarsStyles.starsRow} pointerEvents="none">
      {[1, 2, 3, 4, 5].map(i => (
        <Ionicons
          key={`star-${i}`}
          name={i <= n ? 'star' : 'star-outline'}
          size={12}
          color={i <= n ? accentColor : mutedColor}
        />
      ))}
    </View>
  );
}

const STAR_TO_TRUST: BorrowerTrustLevel[] = ['red', 'orange', 'yellow', 'blue', 'green'];

function StatChip({
  label,
  value,
  colors,
  chipStyles,
  tone = 'neutral',
}: {
  label: string;
  value: number;
  colors: AppColors;
  chipStyles: Pick<
    ReturnType<typeof makeBorrowersListStyles>,
    'statChip' | 'statChipValue' | 'statChipLabel'
  >;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'muted';
}) {
  const bg =
    tone === 'success'
      ? colors.pistaSoft
      : tone === 'warning'
        ? colors.pendingSoft
        : tone === 'danger'
          ? colors.dangerSoft
          : tone === 'muted'
            ? colors.surface
            : colors.primarySoft;
  const fg =
    tone === 'success'
      ? colors.pistaDeep
      : tone === 'warning'
        ? colors.warningText
        : tone === 'danger'
          ? colors.danger
          : tone === 'muted'
            ? colors.mutedText
            : colors.primary;

  if ((tone === 'danger' || tone === 'warning') && value === 0) {
    return null;
  }

  return (
    <View style={[chipStyles.statChip, { backgroundColor: bg }]}>
      <Text style={[chipStyles.statChipValue, { color: fg }]}>{value}</Text>
      <Text style={[chipStyles.statChipLabel, { color: fg }]}>{label}</Text>
    </View>
  );
}

const fiveStarsStyles = StyleSheet.create({
  starsRow: {
    flexDirection: 'row',
    gap: 1,
  },
});

function makeBorrowersListStyles(colors: AppColors) {
  return StyleSheet.create({
    summarySection: {
      backgroundColor: colors.purpleSoft,
      borderRadius: 12,
      paddingVertical: 8,
      paddingHorizontal: 10,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.purpleBorder,
    },
    summaryHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      flexWrap: 'wrap',
    },
    summaryTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.1,
    },
    summaryMiniStats: {
      flexDirection: 'row',
      alignItems: 'center',
      flexShrink: 1,
      flexWrap: 'wrap',
      gap: 2,
    },
    miniStat: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 3,
    },
    miniStatVal: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.primary,
      fontVariant: ['tabular-nums'],
    },
    miniStatLbl: {
      fontSize: 9,
      fontWeight: '600',
      color: colors.mutedText,
      textTransform: 'lowercase',
    },
    miniStatSep: {
      fontSize: 10,
      color: colors.mutedText,
      marginHorizontal: 2,
      opacity: 0.6,
    },
    moneyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 8,
      paddingTop: 8,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.purpleHairline,
    },
    moneyCol: {
      flex: 1,
    },
    moneyDivider: {
      width: 1,
      height: 28,
      backgroundColor: colors.purpleHairline,
      marginHorizontal: 8,
    },
    moneyLabel: {
      fontSize: 9,
      fontWeight: '700',
      color: colors.mutedText,
      textTransform: 'uppercase',
      letterSpacing: 0.35,
      marginBottom: 2,
    },
    moneyValue: {
      fontSize: 14,
      fontWeight: '800',
      color: colors.primary,
      fontVariant: ['tabular-nums'],
    },
    listHeading: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.mutedText,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      marginBottom: 10,
    },
    card: {
      backgroundColor: colors.white,
      borderRadius: 14,
      padding: 14,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: colors.cardShadow,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 12,
      elevation: 3,
    },
    cardPressed: {
      opacity: 0.96,
    },
    cardTop: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    avatar: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      fontSize: 15,
      fontWeight: '800',
      color: colors.primary,
    },
    cardTitleBlock: {
      flex: 1,
      minWidth: 0,
    },
    borrowerName: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.text,
    },
    borrowerPhone: {
      fontSize: 12,
      color: colors.mutedText,
      marginTop: 2,
    },
    flagBtn: {
      padding: 6,
    },
    statsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
      marginTop: 14,
    },
    statChip: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 10,
      minWidth: 56,
      alignItems: 'center',
    },
    statChipValue: {
      fontSize: 14,
      fontWeight: '800',
      fontVariant: ['tabular-nums'],
    },
    statChipLabel: {
      fontSize: 9,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.3,
      marginTop: 1,
      opacity: 0.9,
    },
    detailRow: {
      flexDirection: 'row',
      alignItems: 'stretch',
      marginTop: 12,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    detailCol: {
      flex: 1,
      minWidth: 0,
    },
    detailDivider: {
      width: 1,
      backgroundColor: colors.border,
      marginHorizontal: 6,
    },
    detailLabel: {
      fontSize: 9,
      color: colors.mutedText,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.25,
      marginBottom: 3,
    },
    detailValue: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.text,
      fontVariant: ['tabular-nums'],
    },
    flagBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 10,
      paddingVertical: 8,
      paddingHorizontal: 10,
      backgroundColor: colors.dangerSoft,
      borderRadius: 10,
    },
    flagBannerText: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.danger,
    },
    emptyCard: {
      alignItems: 'center',
      paddingVertical: 36,
      paddingHorizontal: 24,
      backgroundColor: colors.surface,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 8,
    },
    emptyTitle: {
      fontSize: 16,
      fontWeight: '700',
      color: colors.text,
    },
    emptySub: {
      fontSize: 13,
      color: colors.mutedText,
      textAlign: 'center',
    },
  });
}

function makeTrustModalStyles(colors: AppColors) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: 'rgba(15,23,42,0.45)',
      justifyContent: 'center',
      paddingHorizontal: 22,
    },
    card: {
      backgroundColor: colors.white,
      borderRadius: 18,
      padding: 20,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: colors.cardShadow,
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.12,
      shadowRadius: 20,
      elevation: 8,
    },
    title: { fontSize: 18, fontWeight: '800', color: colors.text },
    subtitle: { fontSize: 15, fontWeight: '700', color: colors.primary, marginTop: 4 },
    hint: { fontSize: 13, color: colors.mutedText, marginTop: 10, marginBottom: 14 },
    starRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 14, marginBottom: 4 },
    flagRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 18,
      paddingTop: 16,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.border,
      gap: 12,
    },
    flagTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
    flagSub: { fontSize: 12, color: colors.mutedText, marginTop: 2 },
    doneBtn: {
      marginTop: 16,
      paddingVertical: 14,
      borderRadius: 12,
      backgroundColor: colors.text,
      alignItems: 'center',
    },
    doneBtnText: { fontSize: 15, fontWeight: '700', color: colors.white },
    reviewInput: {
      marginTop: 12,
      minHeight: 72,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 14,
      color: colors.text,
      textAlignVertical: 'top',
    },
  });
}

export function BorrowersListScreen() {
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const styles = useMemo(() => makeBorrowersListStyles(colors), [colors]);
  const trustModalStyles = useMemo(() => makeTrustModalStyles(colors), [colors]);
  const statChipStyleProps = useMemo(
    () => ({
      statChip: styles.statChip,
      statChipValue: styles.statChipValue,
      statChipLabel: styles.statChipLabel,
    }),
    [styles],
  );
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const { auth, borrowerLens } = useAppSelector(s => s);
  const { showErrorToast } = useErrorToast();
  const [trustModal, setTrustModal] = useState<{ id: string; name: string } | null>(null);
  const [trustModalReview, setTrustModalReview] = useState('');
  const [trustModalStars, setTrustModalStars] = useState(0);
  const [trustSaving, setTrustSaving] = useState(false);
  const [borrowerRows, setBorrowerRows] = useState<BorrowerAggregate[]>([]);
  const [portfolioSummary, setPortfolioSummary] = useState<BorrowerListSummary | null>(null);
  const [loading, setLoading] = useState(false);

  const loadBorrowers = useCallback(
    async (opts?: { showSkeleton?: boolean }) => {
      const showSkeleton = opts?.showSkeleton ?? false;
      if (!auth.accessToken || !auth.refreshToken) {
        setBorrowerRows([]);
        return;
      }
      if (showSkeleton) setLoading(true);
      try {
        const result = await getBorrowerListWithRefresh({
          accessToken: auth.accessToken,
          refreshToken: auth.refreshToken,
        });
        dispatch(
          setAuthTokens({
            accessToken: result.session.accessToken,
            refreshToken: result.session.refreshToken,
          }),
        );
        setPortfolioSummary(result.summary ?? null);
        const mapped: BorrowerAggregate[] = result.rows.map(r => {
          const rawR = r.rating;
          const serverRating =
            rawR != null && typeof rawR === 'number' && !Number.isNaN(rawR)
              ? Math.min(5, Math.max(1, Math.round(rawR)))
              : null;
          return {
            id: r.borrower_id,
            name: r.name,
            phone: formatBorrowerPhone(r.whatsapp_phone),
            serverFlagged: Boolean(r.flagged),
            serverRating,
            total: r.total_loans,
            active: r.active_loans,
            closed: r.closed_loans,
            overdue: r.overdue_loans,
            totalPrincipal: r.deployed_amount,
            totalReceived: r.received_amount,
            duesPending: r.dues_pending,
          };
        });
        mapped.sort((a, b) => b.totalPrincipal - a.totalPrincipal);
        setBorrowerRows(mapped);
      } catch (e) {
        setBorrowerRows([]);
        setPortfolioSummary(null);
        showErrorToast(e instanceof Error ? e.message : 'Unable to load borrowers');
      } finally {
        if (showSkeleton) setLoading(false);
      }
    },
    [auth.accessToken, auth.refreshToken, dispatch, showErrorToast],
  );

  useEffect(() => {
    void loadBorrowers({ showSkeleton: true });
  }, [loadBorrowers]);

  const { refreshing, onRefresh } = usePullToRefresh(() => loadBorrowers({ showSkeleton: false }));

  useEffect(() => {
    if (!trustModal) return;
    const r = borrowerRows.find(x => x.id === trustModal.id)?.serverRating;
    setTrustModalStars(r != null && r >= 1 ? r : 0);
  }, [trustModal, borrowerRows]);

  const portfolio = useMemo(() => {
    if (portfolioSummary) {
      return {
        borrowerCount: portfolioSummary.total_borrowers,
        totalAgreements: portfolioSummary.total_loans,
        active: portfolioSummary.active_loans,
        closed: portfolioSummary.closed_loans,
        totalPrincipal: portfolioSummary.deployed_amount,
        totalReceived: portfolioSummary.received_amount,
      };
    }
    // Fallback (in case backend doesn't send summary)
    let borrowerCount = borrowerRows.length;
    let totalAgreements = 0;
    let active = 0;
    let closed = 0;
    let totalPrincipal = 0;
    let totalReceived = 0;
    borrowerRows.forEach(r => {
      totalAgreements += r.total;
      active += r.active;
      closed += r.closed;
      totalPrincipal += r.totalPrincipal;
      totalReceived += r.totalReceived;
    });
    return { borrowerCount, totalAgreements, active, closed, totalPrincipal, totalReceived };
  }, [borrowerRows, portfolioSummary]);

  const modalLens = trustModal ? borrowerLens[trustModal.id] : undefined;
  const modalFlagged = modalLens?.flagged ?? false;
  const modalStarAccent =
    trustModalStars >= 1 ? TRUST_LEVEL_COLORS[STAR_TO_TRUST[trustModalStars - 1]] : colors.mutedText;

  const closeTrustModal = () => {
    setTrustModal(null);
    setTrustModalReview('');
    setTrustModalStars(0);
    setTrustSaving(false);
  };

  const openTrustModal = (id: string, name: string) => {
    setTrustModal({ id, name });
    setTrustModalReview('');
  };

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <RefreshableScrollView
        style={sharedStyles.screen}
        contentContainerStyle={[sharedStyles.listContent, { paddingTop: 12 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
      >
        <View style={styles.summarySection}>
          <View style={styles.summaryHeaderRow}>
            <Text style={styles.summaryTitle}>Portfolio</Text>
            <View style={styles.summaryMiniStats}>
              <View style={styles.miniStat}>
                <Text style={styles.miniStatVal}>{portfolio.borrowerCount}</Text>
                <Text style={styles.miniStatLbl}>borrowers</Text>
              </View>
              <Text style={styles.miniStatSep}>·</Text>
              <View style={styles.miniStat}>
                <Text style={styles.miniStatVal}>{portfolio.totalAgreements}</Text>
                <Text style={styles.miniStatLbl}>loans</Text>
              </View>
              <Text style={styles.miniStatSep}>·</Text>
              <View style={styles.miniStat}>
                <Text style={[styles.miniStatVal, { color: colors.pistaDeep }]}>{portfolio.active}</Text>
                <Text style={styles.miniStatLbl}>act</Text>
              </View>
              <Text style={styles.miniStatSep}>·</Text>
              <View style={styles.miniStat}>
                <Text style={[styles.miniStatVal, { color: colors.mutedText }]}>{portfolio.closed}</Text>
                <Text style={styles.miniStatLbl}>closed</Text>
              </View>
            </View>
          </View>
          <View style={styles.moneyRow}>
            <View style={styles.moneyCol}>
              <Text style={styles.moneyLabel}>Deployed</Text>
              <Text style={styles.moneyValue}>{formatCompactInr(portfolio.totalPrincipal)}</Text>
            </View>
            <View style={styles.moneyDivider} />
            <View style={styles.moneyCol}>
              <Text style={styles.moneyLabel}>Received</Text>
              <Text style={[styles.moneyValue, { color: colors.pistaDeep }]}>
                {formatCompactInr(portfolio.totalReceived)}
              </Text>
            </View>
          </View>
        </View>

        <Text style={styles.listHeading}>All borrowers</Text>

        {loading ? (
          [0, 1, 2, 3].map(i => (
            <View key={`borrower-list-skeleton-${i}`} style={styles.card}>
              <View style={styles.cardTop}>
                <SkeletonBlock style={styles.avatar} />
                <View style={{ flex: 1, gap: 6 }}>
                  <SkeletonBlock style={{ height: 16, borderRadius: 8, width: '70%' }} />
                  <SkeletonBlock style={{ height: 12, borderRadius: 8, width: '45%' }} />
                </View>
                <SkeletonBlock style={{ height: 18, width: 70, borderRadius: 10 }} />
              </View>
              <View style={[styles.statsRow, { marginTop: 14 }]}>
                <SkeletonBlock style={{ height: 28, width: 72, borderRadius: 10 }} />
                <SkeletonBlock style={{ height: 28, width: 72, borderRadius: 10 }} />
                <SkeletonBlock style={{ height: 28, width: 72, borderRadius: 10 }} />
              </View>
              <View style={styles.detailRow}>
                <View style={styles.detailCol}>
                  <SkeletonBlock style={{ height: 10, width: 60, borderRadius: 8, marginBottom: 6 }} />
                  <SkeletonBlock style={{ height: 12, width: 70, borderRadius: 8 }} />
                </View>
                <View style={styles.detailDivider} />
                <View style={styles.detailCol}>
                  <SkeletonBlock style={{ height: 10, width: 60, borderRadius: 8, marginBottom: 6 }} />
                  <SkeletonBlock style={{ height: 12, width: 70, borderRadius: 8 }} />
                </View>
                <View style={styles.detailDivider} />
                <View style={styles.detailCol}>
                  <SkeletonBlock style={{ height: 10, width: 70, borderRadius: 8, marginBottom: 6 }} />
                  <SkeletonBlock style={{ height: 12, width: 60, borderRadius: 8 }} />
                </View>
              </View>
            </View>
          ))
        ) : borrowerRows.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="people-outline" size={40} color={colors.mutedText} />
            <Text style={styles.emptyTitle}>No borrowers yet</Text>
            <Text style={styles.emptySub}>Create an agreement to add someone here.</Text>
          </View>
        ) : (
          borrowerRows.map(b => {
            const flagged = borrowerLens[b.id]?.flagged ?? b.serverFlagged;
            const starCount = b.serverRating ?? 0;
            const starAccent =
              starCount >= 1 ? TRUST_LEVEL_COLORS[STAR_TO_TRUST[starCount - 1]] : colors.mutedText;
            return (
              <Pressable
                key={b.id}
                style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
                onPress={() =>
                  navigation.navigate('BorrowerDashboard', { borrowerId: b.id, borrowerName: b.name })
                }
              >
                <View style={styles.cardTop}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{initials(b.name)}</Text>
                  </View>
                  <View style={styles.cardTitleBlock}>
                    <Text style={styles.borrowerName} numberOfLines={1}>
                      {b.name}
                    </Text>
                    <Text style={styles.borrowerPhone} numberOfLines={1}>
                      {b.phone}
                    </Text>
                  </View>
                  <Pressable
                    hitSlop={10}
                    style={styles.flagBtn}
                    onPress={() => openTrustModal(b.id, b.name)}
                  >
                    <View style={{ alignItems: 'flex-end' }}>
                      <TrustStarRow count={starCount} accentColor={starAccent} mutedColor={colors.mutedText} />
                    </View>
                  </Pressable>
                  <Ionicons name="chevron-forward" size={20} color={colors.mutedText} />
                </View>

                <View style={styles.statsRow}>
                  <StatChip label="Active" value={b.active} colors={colors} chipStyles={statChipStyleProps} tone="success" />
                  <StatChip label="Total" value={b.total} colors={colors} chipStyles={statChipStyleProps} tone="neutral" />
                  <StatChip label="Closed" value={b.closed} colors={colors} chipStyles={statChipStyleProps} tone="muted" />
                  <StatChip label="Overdue" value={b.overdue} colors={colors} chipStyles={statChipStyleProps} tone="danger" />
                </View>

                <View style={styles.detailRow}>
                  <View style={styles.detailCol}>
                    <Text style={styles.detailLabel}>Deployed</Text>
                    <Text style={styles.detailValue}>{formatCompactInr(b.totalPrincipal)}</Text>
                  </View>
                  <View style={styles.detailDivider} />
                  <View style={styles.detailCol}>
                    <Text style={styles.detailLabel}>Received</Text>
                    <Text style={[styles.detailValue, { color: colors.pistaDeep }]}>
                      {formatCompactInr(b.totalReceived)}
                    </Text>
                  </View>
                  <View style={styles.detailDivider} />
                  <View style={styles.detailCol}>
                    <Text style={styles.detailLabel}>Due pending</Text>
                    <Text style={styles.detailValue}>{formatCompactInr(b.duesPending)}</Text>
                  </View>
                </View>

                {flagged ? (
                  <View style={styles.flagBanner}>
                    <Ionicons name="alert-circle" size={14} color={colors.danger} />
                    <Text style={styles.flagBannerText}>Flagged for trust review</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })
        )}
      </RefreshableScrollView>

      <Modal visible={trustModal != null} transparent animationType="fade" onRequestClose={closeTrustModal}>
        <View style={trustModalStyles.root}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeTrustModal} accessibilityLabel="Close" />
          <View style={trustModalStyles.card}>
            <Text style={trustModalStyles.title}>Trust level</Text>
            {trustModal ? (
              <Text style={trustModalStyles.subtitle} numberOfLines={1}>
                {trustModal.name}
              </Text>
            ) : null}
            <Text style={trustModalStyles.hint}>
              Add an optional note, then tap a star to save (1–5). 5 = highest trust.
            </Text>
            <TextInput
              value={trustModalReview}
              onChangeText={setTrustModalReview}
              placeholder="Optional review for this borrower"
              placeholderTextColor={colors.mutedText}
              style={trustModalStyles.reviewInput}
              multiline
              editable={!trustSaving}
            />
            <View style={trustModalStyles.starRow}>
              {trustSaving ? (
                <ActivityIndicator size="large" color={colors.primary} />
              ) : (
                [1, 2, 3, 4, 5].map(n => {
                  const on = n <= trustModalStars;
                  return (
                    <Pressable
                      key={`modal-star-${n}`}
                      hitSlop={10}
                      onPress={() => {
                        const accessToken = auth.accessToken;
                        const refreshToken = auth.refreshToken;
                        if (!trustModal || !accessToken || !refreshToken || trustSaving) return;
                        const prevStars = trustModalStars;
                        setTrustModalStars(n);
                        void (async () => {
                          setTrustSaving(true);
                          try {
                            const nextSession = await rateBorrowerWithRefresh(
                              { accessToken, refreshToken },
                              {
                                borrower_id: trustModal.id,
                                rating: n,
                                review: trustModalReview.trim(),
                              },
                            );
                            dispatch(setAuthTokens(nextSession));
                            dispatch(
                              setBorrowerTrustLevel({
                                borrowerId: trustModal.id,
                                trustLevel: STAR_TO_TRUST[n - 1],
                              }),
                            );
                            setBorrowerRows(prev =>
                              prev.map(row =>
                                row.id === trustModal.id ? { ...row, serverRating: n } : row,
                              ),
                            );
                            closeTrustModal();
                          } catch (e) {
                            showErrorToast(e instanceof Error ? e.message : 'Could not save rating');
                            setTrustModalStars(prevStars);
                          } finally {
                            setTrustSaving(false);
                          }
                        })();
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Save rating ${n} stars`}
                    >
                      <Ionicons
                        name={on ? 'star' : 'star-outline'}
                        size={28}
                        color={on ? modalStarAccent : colors.mutedText}
                      />
                    </Pressable>
                  );
                })
              )}
            </View>
            {trustModal ? (
              <View style={trustModalStyles.flagRow}>
                <View style={{ flex: 1 }}>
                  <Text style={trustModalStyles.flagTitle}>Flag for review</Text>
                  <Text style={trustModalStyles.flagSub}>Show a warning banner on this card.</Text>
                </View>
                <Switch
                  value={modalFlagged}
                  onValueChange={v => {
                    void dispatch(setBorrowerFlag({ borrowerId: trustModal.id, flagged: v }));
                  }}
                  trackColor={{ false: colors.border, true: colors.dangerSoft }}
                  thumbColor={modalFlagged ? colors.danger : colors.mutedText}
                />
              </View>
            ) : null}
            <Pressable
              onPress={closeTrustModal}
              style={({ pressed }) => [trustModalStyles.doneBtn, pressed && { opacity: 0.9 }]}
            >
              <Text style={trustModalStyles.doneBtnText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
