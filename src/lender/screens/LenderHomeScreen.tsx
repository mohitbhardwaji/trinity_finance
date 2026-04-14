import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { TabScreenHeader } from '../../components/navigation/AppChromeHeader';
import { FeaturedAgreementCard } from '../components/home/FeaturedAgreementCard';
import { UpcomingPaymentRow } from '../components/home/UpcomingPaymentRow';
import type { LenderHomeStackParamList } from '../navigation/types';
import { colors } from '../../theme';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { applyPenaltySweep } from '../../store/agreementsSlice';
import { formatCompactInr, formatInr, initials } from '../../utils/currency';
import { EarningsVsPaymentsChart } from '../../components/dashboard/EarningsVsPaymentsChart';
import type { Agreement, AgreementModel } from '../../types';
import {
  buildCollectionsTrend,
  type ChartPeriod,
} from '../utils/collectionsTrendBuckets';
import {
  buildUpcomingPaymentRows,
  parseLocalDay,
  startOfDay,
  uniqueBorrowersFromAgreements,
} from '../utils/lenderHomeLists';

const BASE_LENDER_CURVE = [52, 78, 108, 186, 124, 86];

const AVATAR_RING = ['#7C3AED', '#0D9488', '#3D5AFE', '#0EA5E9', '#059669', '#C026D3'] as const;

function SectionHeader({ title, onSeeAll }: { title: string; onSeeAll?: () => void }) {
  return (
    <View style={styles.sectionHeadRow}>
      <Text style={styles.sectionHeadTitle}>{title}</Text>
      {onSeeAll ? (
        <Pressable onPress={onSeeAll} hitSlop={8} accessibilityRole="button" accessibilityLabel="See all">
          <Text style={styles.seeAllText}>See all</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function PillSummaryRow({
  label,
  value,
  iconBg,
  leftTone,
  rightTone,
}: {
  label: string;
  value: string;
  iconBg: string;
  leftTone: string;
  rightTone: string;
}) {
  return (
    <View style={styles.pillOuter}>
      <View style={[StyleSheet.absoluteFill, styles.pillSplit]} pointerEvents="none">
        <View style={[styles.pillHalf, { backgroundColor: leftTone }]} />
        <View style={[styles.pillHalf, { backgroundColor: rightTone }]} />
      </View>
      <View style={styles.pillInner}>
        <View style={[styles.pillIconCircle, { backgroundColor: iconBg }]}>
          <Text style={styles.pillIconRupee}>{'\u20B9'}</Text>
        </View>
        <Text style={styles.pillLabel} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.pillValue} numberOfLines={1}>
          {value}
        </Text>
      </View>
    </View>
  );
}

const PERIOD_TABS: { key: ChartPeriod; label: string }[] = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

type HomeNav = NativeStackNavigationProp<LenderHomeStackParamList, 'LenderDashboard'>;

export function LenderHomeScreen() {
  const navigation = useNavigation<HomeNav>();
  const dispatch = useAppDispatch();
  const { agreements, currentUserId } = useAppSelector(s => s);
  const [chartPeriod, setChartPeriod] = useState<ChartPeriod>('week');

  useEffect(() => {
    dispatch(applyPenaltySweep());
  }, [dispatch]);

  const parentNav = () => navigation.getParent();

  const lenderAgreements = useMemo(
    () => agreements.filter(a => a.lender.id === currentUserId),
    [agreements, currentUserId],
  );

  const stats = useMemo(() => {
    let totalLent = 0;
    let active = 0;
    let lenderOverdue = 0;
    const modelCounts: Record<AgreementModel, number> = {
      'Interest First + Installment Principal': 0,
      'Periodic Interest + Flexible Principal': 0,
      'Profit Sharing': 0,
    };
    let onTime = 0;
    let delayed = 0;
    const today = new Date();

    lenderAgreements.forEach(agreement => {
      totalLent += agreement.principal;
      if (agreement.status === 'Active') active += 1;
      if (agreement.status === 'Overdue') lenderOverdue += 1;
      modelCounts[agreement.model] += 1;

      agreement.payments.forEach(p => {
        const due = new Date(p.dueDate);
        if (p.status === 'Accepted') {
          onTime += 1;
        } else if (p.status === 'Pending' && due < today) {
          delayed += 1;
        }
      });
    });

    return { totalLent, active, lenderOverdue, modelCounts, onTime, delayed };
  }, [lenderAgreements]);

  const { dueNext30Sum, featuredAgreement, pendingTotalFeatured } = useMemo(() => {
    const today = startOfDay(new Date());
    const horizon = new Date(today);
    horizon.setDate(horizon.getDate() + 30);

    let sum30 = 0;
    lenderAgreements.forEach(a => {
      a.payments.forEach(p => {
        if (p.status !== 'Pending') return;
        const due = parseLocalDay(p.dueDate);
        if (due >= today && due <= horizon) {
          sum30 += p.amount;
        }
      });
    });

    let best: Agreement | null = null;
    let bestDue = '';
    let bestPending = 0;

    for (const a of lenderAgreements) {
      const pending = a.payments.filter(p => p.status === 'Pending');
      if (pending.length === 0) continue;
      let nextDue = pending[0];
      for (let i = 1; i < pending.length; i++) {
        if (pending[i].dueDate < nextDue.dueDate) nextDue = pending[i];
      }
      if (!best || nextDue.dueDate < bestDue) {
        best = a;
        bestDue = nextDue.dueDate;
        bestPending = pending.reduce((s, p) => s + p.amount, 0);
      }
    }

    return {
      dueNext30Sum: sum30,
      featuredAgreement: best,
      pendingTotalFeatured: bestPending,
    };
  }, [lenderAgreements]);

  const borrowers = useMemo(() => uniqueBorrowersFromAgreements(lenderAgreements), [lenderAgreements]);

  const { chartXLabels, chartValues, chartPeakIndex, chartHeadlineTotal } = useMemo(() => {
    const { labels, buckets, peakIndex, totalInView } = buildCollectionsTrend(
      lenderAgreements,
      chartPeriod,
    );
    if (totalInView < 1) {
      const floor = Math.max(15000, Math.round(stats.totalLent * 0.06));
      const series = BASE_LENDER_CURVE.map(v => Math.round((v / 200) * floor));
      return {
        chartXLabels: labels,
        chartValues: series,
        chartPeakIndex: 3,
        chartHeadlineTotal: 0,
      };
    }
    return {
      chartXLabels: labels,
      chartValues: buckets,
      chartPeakIndex: peakIndex,
      chartHeadlineTotal: totalInView,
    };
  }, [lenderAgreements, chartPeriod, stats.totalLent]);

  const upcomingPayments = useMemo(
    () => buildUpcomingPaymentRows(lenderAgreements).slice(0, 12),
    [lenderAgreements],
  );

  const tabNavigate = (name: string, params?: Record<string, unknown>) => {
    const nav = parentNav() as { navigate: (n: string, p?: Record<string, unknown>) => void } | undefined;
    nav?.navigate(name, params);
  };

  const openRecentFocusSeeAll = () => navigation.navigate('HomeSeeAllRecentFocus');

  const openUpcomingSeeAll = () => navigation.navigate('HomeSeeAllUpcoming');

  const openAgreementDetail = (agreementId: string) =>
    tabNavigate('LenderAgreements', { screen: 'AgreementDetail', params: { agreementId } });

  const openBorrowersList = () => navigation.navigate('HomeSeeAllBorrowers');

  const openBorrower = (borrowerId: string, borrowerName: string) =>
    tabNavigate('LenderBorrowers', { screen: 'BorrowerDashboard', params: { borrowerId, borrowerName } });

  const openCreateAgreement = () =>
    tabNavigate('LenderAgreements', { screen: 'CreateAgreement', params: { lenderOnly: true } });

  const activeCount = lenderAgreements.filter(a => a.status === 'Active' || a.status === 'Overdue').length;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TabScreenHeader title="Investor home" variant="lender" />

        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Portfolio at a glance</Text>
          <Text style={styles.heroSub}>
            {activeCount === 0
              ? 'No active agreements yet — add a borrower to get started.'
              : `You are tracking ${activeCount} active ${activeCount === 1 ? 'agreement' : 'agreements'}.`}
          </Text>
        </View>

        <View style={styles.pillStack}>
          <PillSummaryRow
            label="Principal outstanding"
            value={formatInr(stats.totalLent)}
            iconBg={colors.purple}
            leftTone="#F5F3FF"
            rightTone="#EDE9FE"
          />
          <PillSummaryRow
            label="Due in next 30 days"
            value={formatInr(dueNext30Sum)}
            iconBg={colors.successDeep}
            leftTone="#ECFDF5"
            rightTone="#D1FAE5"
          />
        </View>

        <SectionHeader title="Your borrowers" onSeeAll={openBorrowersList} />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.borrowersRow}
        >
          <Pressable
            style={styles.addCircle}
            onPress={openCreateAgreement}
            accessibilityRole="button"
            accessibilityLabel="Add agreement"
          >
            <Ionicons name="add" size={28} color={colors.white} />
          </Pressable>
          {borrowers.map((b, i) => (
            <Pressable
              key={b.id}
              style={styles.borrowerItem}
              onPress={() => openBorrower(b.id, b.name)}
              accessibilityRole="button"
              accessibilityLabel={b.name}
            >
              <View style={[styles.avatar, { borderColor: AVATAR_RING[i % AVATAR_RING.length] }]}>
                <Text style={styles.avatarText}>{initials(b.name)}</Text>
              </View>
              <Text style={styles.borrowerName} numberOfLines={1}>
                {b.name.split(/\s+/)[0]}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <SectionHeader title="Recent focus" onSeeAll={openRecentFocusSeeAll} />
        {featuredAgreement ? (
          <FeaturedAgreementCard
            agreement={featuredAgreement}
            primaryLine={featuredAgreement.title}
            secondaryLine={featuredAgreement.model}
            amountLabel={formatCompactInr(pendingTotalFeatured)}
            onPress={() => openAgreementDetail(featuredAgreement.id)}
          />
        ) : (
          <View style={styles.emptyFeature}>
            <Text style={styles.emptyFeatureText}>No pending instalments. Open agreements to review history.</Text>
            <Pressable onPress={openRecentFocusSeeAll} style={styles.emptyFeatureBtn}>
              <Text style={styles.emptyFeatureBtnText}>View agreements</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>Collections trend</Text>
          <Text style={styles.chartSubtitle}>Accepted repayments in the selected window (due-date basis).</Text>
          {chartHeadlineTotal > 0 ? (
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
                <Text style={[styles.periodChipText, chartPeriod === key && styles.periodChipTextActive]}>
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
          <EarningsVsPaymentsChart
            values={chartValues}
            peakIndex={chartPeakIndex}
            xLabels={chartXLabels}
          />
        </View>

        <SectionHeader title="Upcoming payments" onSeeAll={openUpcomingSeeAll} />
        {upcomingPayments.length === 0 ? (
          <View style={styles.upcomingEmpty}>
            <Text style={styles.upcomingEmptyText}>No pending instalments to collect.</Text>
          </View>
        ) : (
          <View style={styles.upcomingList}>
            {upcomingPayments.map((row, index) => (
              <UpcomingPaymentRow
                key={`${row.agreementId}-${row.paymentId}`}
                row={row}
                index={index}
                featured={index === 0}
                onPress={() => openAgreementDetail(row.agreementId)}
              />
            ))}
          </View>
        )}

        <Text style={styles.sectionLabel}>Model mix</Text>
        <View style={styles.modelRow}>
          {(
            [
              ['Model 1', 'Interest First + Installment Principal'],
              ['Model 2', 'Periodic Interest + Flexible Principal'],
              ['Model 3', 'Profit Sharing'],
            ] as const
          ).map(([label, key]) => (
            <View key={key} style={styles.modelChip}>
              <Text style={styles.modelChipLabel}>{label}</Text>
              <Text style={styles.modelChipValue}>{stats.modelCounts[key]}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 20, paddingBottom: 28, gap: 14 },
  hero: { marginTop: -6, gap: 6 },
  heroTitle: { fontSize: 22, fontWeight: '800', color: colors.text, letterSpacing: -0.4 },
  heroSub: { fontSize: 14, color: colors.mutedText, lineHeight: 20, fontWeight: '500' },
  sectionHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingRight: 2,
  },
  sectionHeadTitle: { fontSize: 17, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
  seeAllText: { fontSize: 14, fontWeight: '700', color: colors.success },
  pillStack: { gap: 12, marginTop: 4 },
  pillOuter: {
    borderRadius: 999,
    overflow: 'hidden',
    minHeight: 72,
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.06)',
    position: 'relative',
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  pillSplit: { flexDirection: 'row' },
  pillHalf: { flex: 1 },
  pillInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 12,
  },
  pillIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillIconRupee: { fontSize: 18, fontWeight: '800', color: colors.white },
  pillLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    letterSpacing: -0.1,
  },
  pillValue: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.3,
    maxWidth: '42%',
    textAlign: 'right',
  },
  borrowersRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 18,
    paddingVertical: 4,
    paddingRight: 8,
  },
  addCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  borrowerItem: { alignItems: 'center', width: 72 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  avatarText: { fontSize: 18, fontWeight: '800', color: colors.primary },
  borrowerName: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
    maxWidth: 72,
    textAlign: 'center',
  },
  emptyFeature: {
    borderRadius: 22,
    padding: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    gap: 12,
  },
  emptyFeatureText: { fontSize: 14, color: colors.mutedText, textAlign: 'center', lineHeight: 20 },
  emptyFeatureBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
  },
  emptyFeatureBtnText: { color: colors.white, fontWeight: '700', fontSize: 14 },
  chartCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.07,
    shadowRadius: 20,
    elevation: 4,
    marginTop: 8,
  },
  chartTitle: { fontSize: 17, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
  chartSubtitle: { marginTop: 6, fontSize: 13, color: colors.mutedText, lineHeight: 18 },
  chartHeadline: {
    marginTop: 10,
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.6,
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
  upcomingList: { gap: 10, marginTop: 10 },
  upcomingEmpty: {
    marginTop: 10,
    padding: 16,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  upcomingEmptyText: { fontSize: 14, color: colors.mutedText, textAlign: 'center' },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.mutedText,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: 4,
  },
  modelRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  modelChip: {
    flexGrow: 1,
    minWidth: '30%',
    backgroundColor: colors.pistaSoft,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.pista,
  },
  modelChipLabel: { fontSize: 11, color: colors.mutedText, fontWeight: '600' },
  modelChipValue: { fontSize: 20, fontWeight: '800', color: colors.text, marginTop: 4 },
});
