import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { TabScreenHeader } from '../../components/navigation/AppChromeHeader';
import { EarningsVsPaymentsChart } from '../../components/dashboard/EarningsVsPaymentsChart';
import { useErrorToast } from '../../components/ErrorToastProvider';
import { buildAppRefreshControl } from '../../components/AppRefreshControl';
import { RefreshableScrollView } from '../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import type { AppColors } from '../../theme/colors';
import { useTheme } from '../../theme';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { applyPenaltySweep, setAuthTokens } from '../../store/agreementsSlice';
import { formatCompactInr, formatInr, formatInrLakhCrore } from '../../utils/currency';
import { receivedFromBorrowerOnAgreement } from '../../utils/agreementFinance';
import type { Agreement } from '../../types';
import {
  buildCollectionsTrend,
  type ChartPeriod,
} from '../../lender/utils/collectionsTrendBuckets';
import { getBorrowerDashboardWithRefresh, type BorrowerDashboardData } from '../../auth/api';

const BASE_CURVE = [48, 72, 100, 168, 110, 82];

const PERIOD_TABS: { key: ChartPeriod; label: string }[] = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

function mapChartPeriodToBorrowerType(period: ChartPeriod): 'daily' | 'weekly' | 'monthly' | 'yearly' {
  if (period === 'day') return 'daily';
  if (period === 'week') return 'weekly';
  if (period === 'month') return 'monthly';
  return 'yearly';
}

const SCREEN_W = Dimensions.get('window').width;
/** Match lender home “Recent focus” carousel geometry. */
const BORROWER_LOAN_CARD_W = Math.min(420, Math.round((SCREEN_W - 40) * 0.88));
const LOAN_CARD_GAP = 12;
const LOAN_SNAP_STRIDE = BORROWER_LOAN_CARD_W + LOAN_CARD_GAP;

/** Same theme rotation as `RecentFocusCard` on lender home. */
function getBorrowerLoanFocusThemes(colors: AppColors) {
  return [
    {
      bg: colors.cardBlue,
      border: 'rgba(61, 90, 254, 0.14)',
      artBg: 'rgba(61, 90, 254, 0.10)',
      icon: 'business' as const,
      iconColor: 'rgba(61, 90, 254, 0.24)',
      pillBg: 'rgba(17, 24, 39, 0.88)',
      pillText: colors.white,
    },
    {
      bg: colors.cardPista,
      border: 'rgba(13, 148, 136, 0.14)',
      artBg: 'rgba(13, 148, 136, 0.10)',
      icon: 'cash' as const,
      iconColor: 'rgba(13, 148, 136, 0.22)',
      pillBg: 'rgba(6, 78, 59, 0.92)',
      pillText: colors.white,
    },
    {
      bg: colors.purpleSoft,
      border: 'rgba(124, 58, 237, 0.14)',
      artBg: 'rgba(124, 58, 237, 0.10)',
      icon: 'sparkles' as const,
      iconColor: 'rgba(124, 58, 237, 0.22)',
      pillBg: 'rgba(17, 24, 39, 0.88)',
      pillText: colors.white,
    },
    {
      bg: colors.warningSoft,
      border: 'rgba(180, 83, 9, 0.18)',
      artBg: 'rgba(180, 83, 9, 0.10)',
      icon: 'time' as const,
      iconColor: 'rgba(180, 83, 9, 0.22)',
      pillBg: 'rgba(17, 24, 39, 0.88)',
      pillText: colors.white,
    },
    {
      bg: colors.cardRose,
      border: 'rgba(239, 68, 68, 0.16)',
      artBg: 'rgba(239, 68, 68, 0.08)',
      icon: 'alert-circle' as const,
      iconColor: 'rgba(239, 68, 68, 0.22)',
      pillBg: 'rgba(17, 24, 39, 0.88)',
      pillText: colors.white,
    },
  ] as const;
}

type BorrowerLoanFocusThemes = ReturnType<typeof getBorrowerLoanFocusThemes>;

type BorrowerHomeStyles = ReturnType<typeof makeBorrowerHomeStyles>;

/** Top summary: same visual language as lender home (purple / teal). */
function BorrowerStatHeroCard({
  styles,
  title,
  value,
  variant,
}: {
  styles: BorrowerHomeStyles;
  title: string;
  value: string;
  variant: 'purple' | 'teal';
}) {
  const bg = variant === 'purple' ? '#4C1D95' : '#064E3B';
  const bg2 = variant === 'purple' ? '#6D28D9' : '#0F766E';
  const accent = variant === 'purple' ? '#F472B6' : '#2DD4BF';
  return (
    <View style={[styles.heroStatCard, { backgroundColor: bg }]}>
      <View style={[StyleSheet.absoluteFill, styles.heroStatOverlay, { backgroundColor: bg2 }]} pointerEvents="none" />
      <View style={[styles.heroBlob, styles.heroBlob1, { backgroundColor: 'rgba(255,255,255,0.10)' }]} pointerEvents="none" />
      <View style={[styles.heroBlob, styles.heroBlob2, { backgroundColor: 'rgba(255,255,255,0.08)' }]} pointerEvents="none" />
      <View style={[styles.heroBlob, styles.heroBlob3, { backgroundColor: 'rgba(255,255,255,0.06)' }]} pointerEvents="none" />
      <View style={[styles.heroBlob, styles.heroBlobAccent, { backgroundColor: accent }]} pointerEvents="none" />
      <View style={styles.heroStatContent}>
        <Text style={styles.heroStatTitle} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.heroStatValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>
          {value}
        </Text>
      </View>
    </View>
  );
}

/** Below repayment progress — slate–ink + warm amber (no purple / green). */
function BorrowerToneStatCard({
  styles,
  title,
  value,
  tone,
}: {
  styles: BorrowerHomeStyles;
  title: string;
  value: string;
  tone: 'ink' | 'amber';
}) {
  const palette =
    tone === 'ink'
      ? { bg: '#1E293B', bg2: '#334155', accent: '#38BDF8' }
      : { bg: '#7C2D12', bg2: '#C2410C', accent: '#FDE047' };
  return (
    <View style={[styles.heroStatCard, { backgroundColor: palette.bg }]}>
      <View
        style={[StyleSheet.absoluteFill, styles.heroStatOverlay, { backgroundColor: palette.bg2 }]}
        pointerEvents="none"
      />
      <View style={[styles.heroBlob, styles.heroBlob1, { backgroundColor: 'rgba(255,255,255,0.10)' }]} pointerEvents="none" />
      <View style={[styles.heroBlob, styles.heroBlob2, { backgroundColor: 'rgba(255,255,255,0.08)' }]} pointerEvents="none" />
      <View style={[styles.heroBlob, styles.heroBlob3, { backgroundColor: 'rgba(255,255,255,0.06)' }]} pointerEvents="none" />
      <View style={[styles.heroBlob, styles.heroBlobAccent, { backgroundColor: palette.accent }]} pointerEvents="none" />
      <View style={styles.heroStatContent}>
        <Text style={styles.heroStatTitle} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.heroStatValue} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>
          {value}
        </Text>
      </View>
    </View>
  );
}

type BorrowerLoanHCardProps = {
  styles: BorrowerHomeStyles;
  focusThemes: BorrowerLoanFocusThemes;
  title: string;
  subtitle: string;
  principal: number;
  themeIndex: number;
  onPress: () => void;
};

/** Layout aligned with lender `RecentFocusCard` (split panel + decorative icon + Details pill). */
function BorrowerLoanHCard({
  styles,
  focusThemes,
  title,
  subtitle,
  principal,
  themeIndex,
  onPress,
}: BorrowerLoanHCardProps) {
  const t = focusThemes[themeIndex % focusThemes.length];
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.loanRecentCard,
        { width: BORROWER_LOAN_CARD_W, backgroundColor: t.bg, borderColor: t.border },
        pressed && { opacity: 0.96 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Open loan ${title}`}
    >
      <View style={styles.loanRecentLeft}>
        <Text style={styles.loanRecentPrimary} numberOfLines={2}>
          {title}
        </Text>
        <Text style={styles.loanRecentSecondary} numberOfLines={1}>
          {subtitle}
        </Text>
        <Text style={styles.loanRecentMeta}>Principal</Text>
        <Text style={styles.loanRecentAmount}>{formatCompactInr(principal)}</Text>
        <View style={[styles.loanRecentBtn, { backgroundColor: t.pillBg }]}>
          <Text style={[styles.loanRecentBtnText, { color: t.pillText }]}>Details</Text>
        </View>
      </View>
      <View style={styles.loanRecentRight}>
        <View style={[styles.loanRecentArtBg, { backgroundColor: t.artBg }]} />
        <View style={styles.loanRecentArtIcon}>
          <Ionicons name={t.icon} size={56} color={t.iconColor} />
        </View>
        <View style={styles.loanRecentArtShine} />
      </View>
    </Pressable>
  );
}

function BorrowerLoansCarousel({
  styles,
  itemCount,
  children,
}: {
  styles: BorrowerHomeStyles;
  itemCount: number;
  children: React.ReactNode;
}) {
  const scrollRef = useRef<ScrollView>(null);
  const indexRef = useRef(0);
  const pauseAutoRef = useRef(false);

  useEffect(() => {
    if (itemCount < 2) return;
    const id = setInterval(() => {
      if (pauseAutoRef.current) return;
      indexRef.current = (indexRef.current + 1) % itemCount;
      scrollRef.current?.scrollTo({ x: indexRef.current * LOAN_SNAP_STRIDE, animated: true });
    }, 4800);
    return () => clearInterval(id);
  }, [itemCount]);

  const onScrollBeginDrag = useCallback(() => {
    pauseAutoRef.current = true;
  }, []);

  const onScrollEnd = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    indexRef.current = Math.min(itemCount - 1, Math.max(0, Math.round(x / LOAN_SNAP_STRIDE)));
    pauseAutoRef.current = false;
  }, [itemCount]);

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      decelerationRate="fast"
      snapToInterval={LOAN_SNAP_STRIDE}
      snapToAlignment="start"
      contentContainerStyle={styles.loanRecentRow}
      onScrollBeginDrag={onScrollBeginDrag}
      onMomentumScrollEnd={onScrollEnd}
      onScrollEndDrag={onScrollEnd}
    >
      {children}
    </ScrollView>
  );
}

export function BorrowerHomeScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeBorrowerHomeStyles(colors), [colors]);
  const loanFocusThemes = useMemo(() => getBorrowerLoanFocusThemes(colors), [colors]);
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const { agreements, currentUserId, auth } = useAppSelector(s => s);
  const { showErrorToast } = useErrorToast();
  const [chartPeriod, setChartPeriod] = useState<ChartPeriod>('week');
  const [dashboard, setDashboard] = useState<BorrowerDashboardData | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);

  useEffect(() => {
    dispatch(applyPenaltySweep());
  }, [dispatch]);

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      if (!auth.accessToken || !auth.refreshToken) {
        if (mounted) setDashboard(null);
        return;
      }
      setDashboardLoading(true);
      try {
        const result = await getBorrowerDashboardWithRefresh({
          accessToken: auth.accessToken,
          refreshToken: auth.refreshToken,
        }, { type: mapChartPeriodToBorrowerType(chartPeriod) });
        if (!mounted) return;
        dispatch(
          setAuthTokens({
            accessToken: result.session.accessToken,
            refreshToken: result.session.refreshToken,
          }),
        );
        setDashboard(result.data);
      } catch (e) {
        if (mounted) {
          showErrorToast(e instanceof Error ? e.message : 'Could not load borrower dashboard');
        }
      } finally {
        if (mounted) setDashboardLoading(false);
      }
    };
    void run();
    return () => {
      mounted = false;
    };
  }, [auth.accessToken, auth.refreshToken, chartPeriod, dispatch, showErrorToast]);

  const reloadDashboard = useCallback(async () => {
    const accessToken = auth.accessToken;
    const refreshToken = auth.refreshToken;
    if (!accessToken || !refreshToken) return;
    try {
      const result = await getBorrowerDashboardWithRefresh({
        accessToken,
        refreshToken,
      }, { type: mapChartPeriodToBorrowerType(chartPeriod) });
      dispatch(
        setAuthTokens({
          accessToken: result.session.accessToken,
          refreshToken: result.session.refreshToken,
        }),
      );
      setDashboard(result.data);
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Could not refresh dashboard');
    }
  }, [auth.accessToken, auth.refreshToken, chartPeriod, dispatch, showErrorToast]);

  const { refreshing, onRefresh } = usePullToRefresh(reloadDashboard);

  const parentNav = () => navigation.getParent() as { navigate: (n: string, p?: object) => void } | undefined;

  const borrowerAgreements = useMemo(
    () => agreements.filter(a => a.borrower.id === currentUserId),
    [agreements, currentUserId],
  );

  const lenderCount = useMemo(() => {
    if (dashboard?.loans?.length) {
      return new Set(dashboard.loans.map(l => l.lender_name)).size;
    }
    return new Set(borrowerAgreements.map(a => a.lender.id)).size;
  }, [dashboard, borrowerAgreements]);

  const reduxStats = useMemo(() => {
    let totalPrincipal = 0;
    let paid = 0;
    const pending: { dueDate: string; amount: number }[] = [];
    borrowerAgreements.forEach(a => {
      totalPrincipal += a.principal;
      paid += a.payments.filter(p => p.status === 'Accepted').reduce((s, p) => s + p.amount, 0);
      a.payments.forEach(p => {
        if (p.status === 'Pending') pending.push({ dueDate: p.dueDate, amount: p.amount });
      });
    });
    let nextDueDate: string | null = null;
    let nextDueAmount = 0;
    if (pending.length > 0) {
      const minDate = pending.reduce((m, x) => (x.dueDate < m ? x.dueDate : m), pending[0].dueDate);
      nextDueDate = minDate;
      nextDueAmount = pending.filter(x => x.dueDate === minDate).reduce((s, x) => s + x.amount, 0);
    }
    const remaining = Math.max(0, totalPrincipal - paid);
    const progress = totalPrincipal > 0 ? Math.min(100, Math.round((paid / totalPrincipal) * 100)) : 0;
    return { totalPrincipal, paid, remaining, nextDueAmount, nextDueDate, progress };
  }, [borrowerAgreements]);

  const stats = useMemo(() => {
    if (!dashboard) return reduxStats;
    const totalPrincipal = dashboard.total_borrowed;
    const remaining = Math.max(0, dashboard.remaining);
    const paid = dashboard.paid_back;
    const nextDueAmount = dashboard.next_dues?.amount ?? 0;
    const nextDueDate = dashboard.next_dues?.date ?? null;
    const progress =
      totalPrincipal > 0
        ? Math.min(100, Math.max(0, Math.round(((totalPrincipal - remaining) / totalPrincipal) * 100)))
        : 0;
    return { totalPrincipal, paid, remaining, nextDueAmount, nextDueDate, progress };
  }, [dashboard, reduxStats]);

  const {
    chartXLabels,
    chartValues,
    chartInterestValues,
    chartPeakIndex,
    chartHeadlineTotal,
    chartHeadlinePrincipal,
    chartHeadlineInterest,
    chartRepaymentHasSplit,
  } = useMemo(() => {
    const scaleTotal = dashboard?.total_borrowed ?? reduxStats.totalPrincipal;
    const trendRows = dashboard?.trend ?? [];
    if (trendRows.length > 0) {
      const hasSplit = trendRows.some(
        t => t.principal_repayment != null && t.interest_repayment != null,
      );
      const labels = trendRows.map(t => t.label);
      if (hasSplit) {
        const principalBuckets = trendRows.map(t => Number(t.principal_repayment) || 0);
        const interestBuckets = trendRows.map(t => Number(t.interest_repayment) || 0);
        const combined = principalBuckets.map((p, i) => p + (interestBuckets[i] ?? 0));
        const totalInView = combined.reduce((s, v) => s + v, 0);
        const principalSum = principalBuckets.reduce((s, v) => s + v, 0);
        const interestSum = interestBuckets.reduce((s, v) => s + v, 0);
        const peakIndex = combined.length
          ? combined.reduce((best, cur, idx, arr) => (cur > arr[best] ? idx : best), 0)
          : 0;
        return {
          chartXLabels: labels,
          chartValues: principalBuckets,
          chartInterestValues: interestBuckets,
          chartPeakIndex: peakIndex,
          chartHeadlineTotal: totalInView,
          chartHeadlinePrincipal: principalSum,
          chartHeadlineInterest: interestSum,
          chartRepaymentHasSplit: true,
        };
      }
      const buckets = trendRows.map(t => Number(t.total_repayment) || 0);
      const totalInView = buckets.reduce((s, v) => s + v, 0);
      const peakIndex = buckets.length
        ? buckets.reduce((best, cur, idx, arr) => (cur > arr[best] ? idx : best), 0)
        : 0;
      return {
        chartXLabels: labels,
        chartValues: buckets,
        chartInterestValues: undefined as number[] | undefined,
        chartPeakIndex: peakIndex,
        chartHeadlineTotal: totalInView,
        chartHeadlinePrincipal: 0,
        chartHeadlineInterest: 0,
        chartRepaymentHasSplit: false,
      };
    }
    const { labels, buckets, peakIndex, totalInView } = buildCollectionsTrend(borrowerAgreements, chartPeriod);
    if (totalInView < 1) {
      const floor = Math.max(12000, Math.round(scaleTotal * 0.05));
      const series = BASE_CURVE.map(v => Math.round((v / 200) * floor));
      return {
        chartXLabels: labels,
        chartValues: series,
        chartInterestValues: undefined as number[] | undefined,
        chartPeakIndex: 3,
        chartHeadlineTotal: 0,
        chartHeadlinePrincipal: 0,
        chartHeadlineInterest: 0,
        chartRepaymentHasSplit: false,
      };
    }
    return {
      chartXLabels: labels,
      chartValues: buckets,
      chartInterestValues: undefined as number[] | undefined,
      chartPeakIndex: peakIndex,
      chartHeadlineTotal: totalInView,
      chartHeadlinePrincipal: 0,
      chartHeadlineInterest: 0,
      chartRepaymentHasSplit: false,
    };
  }, [borrowerAgreements, chartPeriod, dashboard?.total_borrowed, dashboard?.trend, reduxStats.totalPrincipal]);

  const sortedLoans = useMemo(() => {
    const rank = (s: Agreement['status']) =>
      s === 'Overdue' ? 0 : s === 'Disputed' ? 1 : s === 'Active' ? 2 : 3;
    return [...borrowerAgreements].sort((a, b) => {
      const d = rank(a.status) - rank(b.status);
      if (d !== 0) return d;
      return a.title.localeCompare(b.title);
    });
  }, [borrowerAgreements]);

  const sortedDashboardLoans = useMemo(() => {
    if (!dashboard?.loans?.length) return [];
    return [...dashboard.loans].sort((a, b) => a.name.localeCompare(b.name));
  }, [dashboard]);

  const openAgreement = useCallback((agreementId: string) => {
    parentNav()?.navigate('BorrowerAgreements', { screen: 'AgreementDetail', params: { agreementId } });
  }, [navigation]);

  const carouselItems = useMemo(() => {
    if (dashboard) {
      return sortedDashboardLoans.map(loan => ({
        key: loan.loan_id,
        title: loan.name,
        lenderName: loan.lender_name,
        principal: loan.principal,
        repaid: loan.repaid,
        status: 'Active' as const,
        onPress: () => openAgreement(loan.loan_id),
      }));
    }
    return sortedLoans.map(a => ({
      key: a.id,
      title: a.title,
      lenderName: a.lender.name,
      principal: a.principal,
      repaid: receivedFromBorrowerOnAgreement(a),
      status: a.status,
      onPress: () => openAgreement(a.id),
    }));
  }, [dashboard, sortedDashboardLoans, sortedLoans, openAgreement]);

  const n = dashboard ? dashboard.loans.length : borrowerAgreements.length;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <RefreshableScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
      >
        <TabScreenHeader title="Borrower home" variant="borrower" />

        {dashboardLoading ? (
          <View style={styles.dashboardLoadingRow}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.dashboardLoadingText}>Refreshing dashboard…</Text>
          </View>
        ) : null}

        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Portfolio</Text>
          <Text style={styles.heroSub}>
            {n === 0
              ? 'No active loans'
              : `${n} loan${n === 1 ? '' : 's'} · ${lenderCount} lender${lenderCount === 1 ? '' : 's'}`}
          </Text>
        </View>

        <View style={styles.heroStatsStack}>
          <View style={styles.heroPrimaryStatsColumn}>
            <View style={styles.heroPrimaryStatCell}>
              <BorrowerStatHeroCard
                styles={styles}
                title="Total borrowed"
                value={formatInrLakhCrore(stats.totalPrincipal)}
                variant="purple"
              />
            </View>
            <View style={styles.heroPrimaryStatCell}>
              <BorrowerStatHeroCard
                styles={styles}
                title="Remaining"
                value={formatInrLakhCrore(stats.remaining)}
                variant="teal"
              />
            </View>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Repayment progress</Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${stats.progress}%` }]} />
          </View>
        </View>

        <View style={styles.secondaryStatsRow}>
          <View style={styles.heroStatCell}>
            <BorrowerToneStatCard
              styles={styles}
              title="Paid back"
              value={formatInrLakhCrore(stats.paid)}
              tone="ink"
            />
          </View>
          <View style={styles.heroStatCell}>
            <BorrowerToneStatCard
              styles={styles}
              title="Next due"
              value={stats.nextDueAmount > 0 ? formatInrLakhCrore(stats.nextDueAmount) : '—'}
              tone="amber"
            />
          </View>
        </View>
        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>Repayment trend</Text>
          {chartRepaymentHasSplit ? (
            chartHeadlineTotal > 0 ? (
              <View style={styles.chartHeadlineSplit}>
                <View style={styles.chartHeadlineSplitCol}>
                  <Text style={styles.chartHeadlineSplitLabel}>Principal</Text>
                  <Text style={styles.chartHeadline}>{formatInr(chartHeadlinePrincipal)}</Text>
                </View>
                <View style={styles.chartHeadlineSplitCol}>
                  <Text style={styles.chartHeadlineSplitLabel}>Interest</Text>
                  <Text style={[styles.chartHeadline, styles.chartHeadlineSplitValueInterest]}>
                    {formatInr(chartHeadlineInterest)}
                  </Text>
                </View>
              </View>
            ) : (
              <Text style={styles.chartHeadlineMuted}>No accepted repayments in this view yet</Text>
            )
          ) : chartHeadlineTotal > 0 ? (
            <Text style={styles.chartHeadline}>{formatInr(chartHeadlineTotal)}</Text>
          ) : (
            <Text style={styles.chartHeadlineMuted}>No accepted repayments in this view yet</Text>
          )}
          <View style={styles.periodRow}>
            {PERIOD_TABS.map(({ key, label }) => (
              <Pressable
                key={key}
                onPress={() => setChartPeriod(key)}
                style={[styles.periodChip, chartPeriod === key && styles.periodChipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: chartPeriod === key }}
              >
                <Text style={[styles.periodChipText, chartPeriod === key && styles.periodChipTextActive]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.chartPlotBleed}>
            <EarningsVsPaymentsChart
              values={chartValues}
              secondaryValues={chartInterestValues}
              peakIndex={chartPeakIndex}
              xLabels={chartXLabels}
            />
          </View>
        </View>

        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>Your loans</Text>
        </View>

        {carouselItems.length === 0 ? (
          <View style={styles.emptyLoans}>
            <Ionicons name="document-text-outline" size={36} color={colors.mutedText} />
            <Text style={styles.emptyLoansText}>{dashboard ? 'No loans yet' : 'No agreements yet'}</Text>
          </View>
        ) : (
          <BorrowerLoansCarousel styles={styles} itemCount={carouselItems.length}>
            {carouselItems.map((item, i) => (
              <BorrowerLoanHCard
                key={item.key}
                styles={styles}
                focusThemes={loanFocusThemes}
                title={item.title}
                subtitle={`${item.lenderName} · ${item.status}`}
                principal={item.principal}
                themeIndex={i}
                onPress={item.onPress}
              />
            ))}
          </BorrowerLoansCarousel>
        )}
      </RefreshableScrollView>
    </SafeAreaView>
  );
}

function makeBorrowerHomeStyles(colors: AppColors) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingBottom: 32, gap: 14 },
  hero: { gap: 6, marginTop: -4 },
  heroTitle: { fontSize: 22, fontWeight: '800', color: colors.text, letterSpacing: -0.4 },
  heroSub: { fontSize: 14, color: colors.mutedText, lineHeight: 20, fontWeight: '500' },
  dashboardLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
    marginBottom: -4,
  },
  dashboardLoadingText: { fontSize: 13, fontWeight: '600', color: colors.mutedText },
  heroStatsStack: { gap: 10, marginTop: 6 },
  heroPrimaryStatsColumn: { flexDirection: 'column', gap: 10 },
  heroPrimaryStatCell: { width: '100%' },
  secondaryStatsRow: { flexDirection: 'row', gap: 10, marginTop: 2 },
  heroStatCell: { flex: 1, minWidth: 0 },
  heroStatCard: {
    borderRadius: 22,
    minHeight: 108,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 22,
    elevation: 6,
  },
  heroStatOverlay: { opacity: 0.6 },
  heroStatContent: { paddingHorizontal: 14, paddingVertical: 14, gap: 8 },
  heroStatTitle: { fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.82)', lineHeight: 16 },
  heroStatValue: { fontSize: 22, fontWeight: '900', color: colors.white, letterSpacing: -0.5 },
  heroBlob: { position: 'absolute', borderRadius: 999 },
  heroBlob1: { width: 120, height: 120, right: -40, top: -50 },
  heroBlob2: { width: 100, height: 100, right: 28, top: -64 },
  heroBlob3: { width: 140, height: 140, left: -56, bottom: -72 },
  heroBlobAccent: { width: 48, height: 48, right: -8, top: 18, opacity: 0.95 },
  card: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  track: {
    height: 12,
    borderRadius: 999,
    backgroundColor: colors.surface,
    marginTop: 12,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: colors.pistaDeep,
  },
  chartCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: colors.cardShadow,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.07,
        shadowRadius: 14,
      },
      android: { elevation: 3 },
      default: {},
    }),
  },
  chartPlotBleed: { marginHorizontal: -18 },
  chartTitle: { fontSize: 17, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
  chartHeadline: {
    marginTop: 10,
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.6,
  },
  chartHeadlineSplit: {
    marginTop: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 20,
  },
  chartHeadlineSplitCol: { minWidth: '42%' as const, flex: 1 },
  chartHeadlineSplitLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  chartHeadlineSplitValueInterest: {
    color: colors.pistaDeep,
  },
  chartHeadlineMuted: {
    marginTop: 10,
    fontSize: 15,
    fontWeight: '600',
    color: colors.mutedText,
  },
  periodRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
    marginBottom: 12,
  },
  periodChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  periodChipActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primary,
  },
  periodChipText: { fontSize: 13, fontWeight: '600', color: colors.mutedText },
  periodChipTextActive: { color: colors.primary, fontWeight: '800' },
  sectionHead: { marginTop: 4, marginBottom: 2 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
  loanRecentRow: {
    flexDirection: 'row',
    gap: LOAN_CARD_GAP,
    paddingVertical: 4,
    paddingRight: 6,
  },
  loanRecentCard: {
    flexDirection: 'row',
    borderRadius: 22,
    overflow: 'hidden',
    minHeight: 148,
    borderWidth: 1,
  },
  loanRecentLeft: {
    flex: 1,
    padding: 16,
    justifyContent: 'center',
    gap: 4,
    minWidth: 0,
  },
  loanRecentPrimary: { fontSize: 13, fontWeight: '800', color: colors.text },
  loanRecentSecondary: { fontSize: 12, color: colors.mutedText, fontWeight: '500' },
  loanRecentMeta: {
    marginTop: 8,
    fontSize: 11,
    fontWeight: '700',
    color: colors.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  loanRecentAmount: {
    marginTop: 4,
    fontSize: 24,
    fontWeight: '900',
    color: colors.text,
    letterSpacing: -0.6,
  },
  loanRecentBtn: {
    alignSelf: 'flex-start',
    marginTop: 12,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 999,
  },
  loanRecentBtnText: { fontSize: 13, fontWeight: '700' },
  loanRecentRight: {
    width: '38%',
    maxWidth: 140,
    position: 'relative',
    overflow: 'hidden',
  },
  loanRecentArtBg: {
    ...StyleSheet.absoluteFill,
  },
  loanRecentArtIcon: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 8,
  },
  loanRecentArtShine: {
    position: 'absolute',
    right: -20,
    top: -30,
    width: 100,
    height: 120,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.35)',
    transform: [{ rotate: '25deg' }],
  },
  emptyLoans: {
    alignItems: 'center',
    paddingVertical: 28,
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  emptyLoansText: { fontSize: 14, color: colors.mutedText, fontWeight: '600' },
  });
}
