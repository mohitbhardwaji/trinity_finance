import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useRoute } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { EarningsVsPaymentsChart } from '../../../components/dashboard/EarningsVsPaymentsChart';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { setAuthTokens, setBorrowerTrustLevel } from '../../../store/agreementsSlice';
import type { AppColors } from '../../../theme/colors';
import { useSharedStyles, useTheme } from '../../../theme';
import { formatCompactInr, formatInr, initials } from '../../../utils/currency';
import type { LenderBorrowersStackParamList } from '../../navigation/types';
import { useErrorToast } from '../../../components/ErrorToastProvider';
import { SkeletonBlock } from '../../../components/SkeletonBlock';
import { buildAppRefreshControl } from '../../../components/AppRefreshControl';
import { RefreshableScrollView } from '../../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../../hooks/usePullToRefresh';
import {
  getBorrowerDetailsWithRefresh,
  rateBorrowerWithRefresh,
  type BorrowerDetailsResponse,
} from '../../../auth/api';
import type { BorrowerTrustLevel } from '../../../types';
import { TRUST_LEVEL_COLORS } from '../../../utils/borrowerTrust';

const BASE_BORROWER_CURVE = [44, 68, 96, 152, 104, 76];

type RouteProps = RouteProp<LenderBorrowersStackParamList, 'BorrowerDashboard'>;

function formatBorrowerPhone(raw: string | null | undefined): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2)}`;
  }
  if (digits.length === 10) {
    return `+91 ${digits}`;
  }
  if (!digits) return '—';
  return `+${digits}`;
}

const STAR_TO_TRUST: BorrowerTrustLevel[] = ['red', 'orange', 'yellow', 'blue', 'green'];

/** API `rating` is 1–5; maps to the same trust bands as star taps. */
function trustLevelFromApiRating(raw: unknown): BorrowerTrustLevel | null {
  if (raw == null || typeof raw !== 'number' || Number.isNaN(raw)) {
    return null;
  }
  const r = Math.min(5, Math.max(1, Math.round(raw)));
  return STAR_TO_TRUST[r - 1];
}

function formatGraphLabel(period: string): string {
  const d = new Date(period);
  if (Number.isNaN(d.getTime())) return period;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function makeBorrowerDashboardStyles(colors: AppColors) {
  return StyleSheet.create({
    scrollPad: { paddingBottom: 28 },
    profileCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: colors.white,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 14,
    },
    avatar: {
      width: 56,
      height: 56,
      borderRadius: 18,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: { fontSize: 18, fontWeight: '800', color: colors.primary },
    profileText: { flex: 1, minWidth: 0 },
    name: { fontSize: 18, fontWeight: '800', color: colors.text },
    phone: { fontSize: 13, color: colors.mutedText, marginTop: 4 },
    trustRow: {
      backgroundColor: colors.white,
      borderRadius: 14,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 12,
    },
    trustLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.mutedText,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: 10,
    },
    starRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    trustHint: { marginTop: 10, fontSize: 12, color: colors.mutedText, lineHeight: 17 },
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
    chartCard: {
      backgroundColor: colors.white,
      borderRadius: 18,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 14,
    },
    chartTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
    chartSubtitle: { marginTop: 6, fontSize: 12, color: colors.mutedText, lineHeight: 17, marginBottom: 6 },
    chartHeadlineSplit: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 16,
      marginBottom: 8,
    },
    chartHeadlineSplitCol: { minWidth: '42%' as const, flex: 1 },
    chartHeadlineSplitLabel: {
      fontSize: 10,
      fontWeight: '700',
      color: colors.mutedText,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: 4,
    },
    chartHeadlineSplitValue: { fontSize: 20, fontWeight: '800', color: colors.text, letterSpacing: -0.4 },
    chartHeadlineSplitValueInterest: { color: colors.pistaDeep },
    miniStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
    mini: {
      width: '31%',
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    miniLbl: { fontSize: 9, fontWeight: '700', color: colors.mutedText, textTransform: 'uppercase' },
    miniVal: { fontSize: 13, fontWeight: '800', color: colors.text, marginTop: 4, fontVariant: ['tabular-nums'] },
    sectionTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.2,
      marginBottom: 4,
    },
    sectionHint: { fontSize: 12, color: colors.mutedText, marginBottom: 10 },
    listShell: {
      maxHeight: 340,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      overflow: 'hidden',
    },
    innerList: { padding: 10, paddingBottom: 16 },
    empty: { textAlign: 'center', color: colors.mutedText, paddingVertical: 24, fontSize: 14 },
    loanCard: {
      backgroundColor: colors.white,
      borderRadius: 14,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 10,
    },
    loanTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
    loanTitle: { fontSize: 14, fontWeight: '800', color: colors.text, flex: 1 },
    loanPill: {
      fontSize: 12,
      fontWeight: '800',
      color: colors.primary,
      backgroundColor: colors.primarySoft,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 999,
    },
    loanRow: {
      flexDirection: 'row',
      alignItems: 'stretch',
      marginTop: 12,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    loanCol: { flex: 1, minWidth: 0 },
    loanDivider: { width: 1, backgroundColor: colors.border, marginHorizontal: 10 },
    loanLabel: {
      fontSize: 10,
      color: colors.mutedText,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.25,
      marginBottom: 3,
    },
    loanValue: { fontSize: 13, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
  });
}

export function BorrowerDashboardScreen() {
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const styles = useMemo(() => makeBorrowerDashboardStyles(colors), [colors]);
  const route = useRoute<RouteProps>();
  const dispatch = useAppDispatch();
  const { borrowerId, borrowerName } = route.params;
  const { auth } = useAppSelector(s => s);
  const { showErrorToast } = useErrorToast();
  const [loading, setLoading] = useState(false);
  const [borrower, setBorrower] = useState<BorrowerDetailsResponse | null>(null);
  const [reviewDraft, setReviewDraft] = useState('');
  const [ratingSaving, setRatingSaving] = useState(false);

  const loadBorrower = useCallback(
    async (opts?: { showSkeleton?: boolean }) => {
      const showSkeleton = opts?.showSkeleton ?? false;
      if (!auth.accessToken || !auth.refreshToken) {
        setBorrower(null);
        return;
      }
      if (showSkeleton) setLoading(true);
      try {
        const result = await getBorrowerDetailsWithRefresh(
          { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
          borrowerId,
        );
        dispatch(
          setAuthTokens({
            accessToken: result.session.accessToken,
            refreshToken: result.session.refreshToken,
          }),
        );
        const b = result.borrower;
        setBorrower(b);
        setReviewDraft(typeof b.reason === 'string' ? b.reason : '');
        const trustFromRating = trustLevelFromApiRating(b.rating);
        if (trustFromRating) {
          dispatch(setBorrowerTrustLevel({ borrowerId, trustLevel: trustFromRating }));
        }
      } catch (e) {
        setBorrower(null);
        showErrorToast(e instanceof Error ? e.message : 'Unable to load borrower');
      } finally {
        if (showSkeleton) setLoading(false);
      }
    },
    [auth.accessToken, auth.refreshToken, borrowerId, dispatch, showErrorToast],
  );

  useEffect(() => {
    void loadBorrower({ showSkeleton: true });
  }, [loadBorrower]);

  const { refreshing, onRefresh } = usePullToRefresh(() => loadBorrower({ showSkeleton: false }));

  const profile = useMemo(() => {
    return {
      phone: formatBorrowerPhone(borrower?.whatsapp_phone),
      initials: initials(borrowerName),
    };
  }, [borrower?.whatsapp_phone, borrowerName]);

  const stats = useMemo(() => {
    return {
      principal: borrower?.deployed_amount ?? 0,
      received: borrower?.received_amount ?? 0,
      duesPending: borrower?.dues_pending ?? 0,
      active: borrower?.active_loans ?? 0,
      overdue: borrower?.overdue_loans ?? 0,
      count: borrower?.total_loans ?? 0,
      closed: borrower?.closed_loans ?? 0,
    };
  }, [borrower]);

  const {
    chartValues,
    chartSecondaryValues,
    chartLabels,
    peakIndex,
    chartGraphHasSplit,
    chartGraphPrincipalSum,
    chartGraphInterestSum,
    chartGraphTotal,
  } = useMemo(() => {
    const rows = Array.isArray(borrower?.graph) ? borrower.graph : [];
    if (rows.length > 0) {
      const labels = rows.map(r => String(r.label ?? '').trim() || formatGraphLabel(String(r.period ?? '')));
      const hasSplit = rows.some(
        r => r.principal_repayment != null && r.interest_repayment != null,
      );
      if (hasSplit) {
        const principal = rows.map(r => Number(r.principal_repayment) || 0);
        const interest = rows.map(r => Number(r.interest_repayment) || 0);
        const combined = principal.map((p, i) => p + (interest[i] ?? 0));
        const peakIdx = combined.length
          ? combined.reduce((best, v, i, arr) => (v > arr[best] ? i : best), 0)
          : 0;
        const principalSum = principal.reduce((s, v) => s + v, 0);
        const interestSum = interest.reduce((s, v) => s + v, 0);
        return {
          chartValues: principal,
          chartSecondaryValues: interest,
          chartLabels: labels,
          peakIndex: peakIdx,
          chartGraphHasSplit: true,
          chartGraphPrincipalSum: principalSum,
          chartGraphInterestSum: interestSum,
          chartGraphTotal: principalSum + interestSum,
        };
      }
      const values = rows.map(r => Number(r.total_repayment) || 0);
      const peakIdx = values.length
        ? values.reduce((best, v, i, arr) => (v > arr[best] ? i : best), 0)
        : 0;
      const total = values.reduce((s, v) => s + v, 0);
      return {
        chartValues: values,
        chartSecondaryValues: undefined as number[] | undefined,
        chartLabels: labels,
        peakIndex: peakIdx,
        chartGraphHasSplit: false,
        chartGraphPrincipalSum: 0,
        chartGraphInterestSum: 0,
        chartGraphTotal: total,
      };
    }
    // Fallback curve if API graph is empty.
    const scale = Math.min(1.12, 0.38 + stats.principal / 420000);
    const series = BASE_BORROWER_CURVE.map(v => Math.round(v * scale));
    const fallbackLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const peakIdx = series.reduce((best, v, i, arr) => (v > arr[best] ? i : best), 0);
    return {
      chartValues: series,
      chartSecondaryValues: undefined as number[] | undefined,
      chartLabels: fallbackLabels,
      peakIndex: peakIdx,
      chartGraphHasSplit: false,
      chartGraphPrincipalSum: 0,
      chartGraphInterestSum: 0,
      chartGraphTotal: 0,
    };
  }, [borrower?.graph, stats.principal]);

  const selectedStars = useMemo(() => {
    const raw = borrower?.rating;
    if (raw != null && typeof raw === 'number' && !Number.isNaN(raw)) {
      return Math.min(5, Math.max(1, Math.round(raw)));
    }
    return 0;
  }, [borrower?.rating]);

  const selectedStarColor =
    selectedStars >= 1 ? TRUST_LEVEL_COLORS[STAR_TO_TRUST[selectedStars - 1]] : colors.mutedText;

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <RefreshableScrollView
        style={sharedStyles.screen}
        contentContainerStyle={[sharedStyles.listContent, styles.scrollPad]}
        showsVerticalScrollIndicator={false}
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
      >
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{profile.initials}</Text>
          </View>
          <View style={styles.profileText}>
            <Text style={styles.name} numberOfLines={1}>
              {borrowerName}
            </Text>
            <Text style={styles.phone} numberOfLines={1}>
              {profile.phone}
            </Text>
          </View>
        </View>

        <View style={styles.trustRow}>
          <Text style={styles.trustLabel}>Trust level</Text>
          <View style={styles.starRow}>
            {ratingSaving ? (
              <ActivityIndicator size="small" color={colors.primary} style={{ marginVertical: 6 }} />
            ) : (
              [1, 2, 3, 4, 5].map(n => {
                const on = selectedStars >= 1 && n <= selectedStars;
                return (
                  <Pressable
                    key={`trust-star-${n}`}
                    hitSlop={8}
                    onPress={() => {
                      const accessToken = auth.accessToken;
                      const refreshToken = auth.refreshToken;
                      if (!accessToken || !refreshToken || ratingSaving) return;
                      void (async () => {
                        setRatingSaving(true);
                        try {
                          dispatch(
                            setBorrowerTrustLevel({ borrowerId, trustLevel: STAR_TO_TRUST[n - 1] }),
                          );
                          const nextSession = await rateBorrowerWithRefresh(
                            { accessToken, refreshToken },
                            {
                              borrower_id: borrowerId,
                              rating: n,
                              review: reviewDraft.trim(),
                            },
                          );
                          dispatch(setAuthTokens(nextSession));
                          const refreshed = await getBorrowerDetailsWithRefresh(nextSession, borrowerId);
                          dispatch(setAuthTokens(refreshed.session));
                          setBorrower(refreshed.borrower);
                          setReviewDraft(
                            typeof refreshed.borrower.reason === 'string'
                              ? refreshed.borrower.reason
                              : reviewDraft.trim(),
                          );
                          const again = trustLevelFromApiRating(refreshed.borrower.rating);
                          if (again) {
                            dispatch(setBorrowerTrustLevel({ borrowerId, trustLevel: again }));
                          }
                        } catch (e) {
                          showErrorToast(e instanceof Error ? e.message : 'Could not save rating');
                        } finally {
                          setRatingSaving(false);
                        }
                      })();
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Save rating ${n} stars`}
                  >
                    <Ionicons
                      name={on ? 'star' : 'star-outline'}
                      size={22}
                      color={on ? selectedStarColor : colors.mutedText}
                    />
                  </Pressable>
                );
              })
            )}
          </View>
          <Text style={styles.trustHint}>
            Optional note below, then tap stars to save (syncs with your borrower list).
          </Text>
          <TextInput
            value={reviewDraft}
            onChangeText={setReviewDraft}
            placeholder="Review or note about this borrower"
            placeholderTextColor={colors.mutedText}
            style={styles.reviewInput}
            multiline
            editable={!ratingSaving && !loading}
          />
        </View>

        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>Repayments trend</Text>
          <Text style={styles.chartSubtitle}>
            Repayment trend from borrower detail API.
          </Text>
          {chartGraphHasSplit && chartGraphTotal > 0 ? (
            <View style={styles.chartHeadlineSplit}>
              <View style={styles.chartHeadlineSplitCol}>
                <Text style={styles.chartHeadlineSplitLabel}>Principal</Text>
                <Text style={styles.chartHeadlineSplitValue}>{formatInr(chartGraphPrincipalSum)}</Text>
              </View>
              <View style={styles.chartHeadlineSplitCol}>
                <Text style={styles.chartHeadlineSplitLabel}>Interest</Text>
                <Text style={[styles.chartHeadlineSplitValue, styles.chartHeadlineSplitValueInterest]}>
                  {formatInr(chartGraphInterestSum)}
                </Text>
              </View>
            </View>
          ) : null}
          <EarningsVsPaymentsChart
            values={chartValues}
            secondaryValues={chartSecondaryValues}
            peakIndex={peakIndex}
            xLabels={chartLabels}
          />
        </View>

        <View style={styles.miniStats}>
          <View style={styles.mini}>
            <Text style={styles.miniLbl}>Borrowings</Text>
            <Text style={styles.miniVal}>{stats.count}</Text>
          </View>
          <View style={styles.mini}>
            <Text style={styles.miniLbl}>Deployed</Text>
            <Text style={styles.miniVal}>{formatCompactInr(stats.principal)}</Text>
          </View>
          <View style={styles.mini}>
            <Text style={styles.miniLbl}>Received</Text>
            <Text style={[styles.miniVal, { color: colors.pistaDeep }]}>{formatCompactInr(stats.received)}</Text>
          </View>
          <View style={styles.mini}>
            <Text style={styles.miniLbl}>Closed loans</Text>
            <Text style={styles.miniVal}>{stats.closed}</Text>
          </View>
          <View style={styles.mini}>
            <Text style={styles.miniLbl}>Overdue loans</Text>
            <Text style={[styles.miniVal, { color: colors.danger }]}>{stats.overdue}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>All loans</Text>
        <Text style={styles.sectionHint}>Scroll this list to see every loan for this borrower.</Text>

        <View style={styles.listShell}>
          <ScrollView
            nestedScrollEnabled
            showsVerticalScrollIndicator
            contentContainerStyle={styles.innerList}
          >
            {loading ? (
              [0, 1, 2].map(i => (
                <View key={`loan-skel-${i}`} style={styles.loanCard}>
                  <SkeletonBlock style={{ height: 14, width: '55%', borderRadius: 8, marginBottom: 10 }} />
                  <SkeletonBlock style={{ height: 12, width: '85%', borderRadius: 8 }} />
                </View>
              ))
            ) : (borrower?.loans?.length ?? 0) === 0 ? (
              <Text style={styles.empty}>No loans yet.</Text>
            ) : (
              borrower!.loans.map((l, idx) => (
                <View key={l.id} style={styles.loanCard}>
                  <View style={styles.loanTop}>
                    <Text style={styles.loanTitle} numberOfLines={1}>
                      {(l.loan_name)}
                    </Text>
                    <Text style={styles.loanPill}>{formatInr(l.principal)}</Text>
                  </View>
                  <View style={styles.loanRow}>
                    <View style={styles.loanCol}>
                      <Text style={styles.loanLabel}>Paid</Text>
                      <Text style={[styles.loanValue, { color: colors.pistaDeep }]}>{formatCompactInr(l.total_paid)}</Text>
                    </View>
                    <View style={styles.loanDivider} />
                    <View style={styles.loanCol}>
                      <Text style={styles.loanLabel}>Remaining</Text>
                      <Text style={styles.loanValue}>{formatCompactInr(l.remaining_amount)}</Text>
                    </View>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </RefreshableScrollView>
    </SafeAreaView>
  );
}
