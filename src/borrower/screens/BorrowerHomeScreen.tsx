import React, { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { TabScreenHeader } from '../../components/navigation/AppChromeHeader';
import { StatusPill } from '../../components/StatusPill';
import { EarningsVsPaymentsChart } from '../../components/dashboard/EarningsVsPaymentsChart';
import { colors } from '../../theme';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { applyPenaltySweep } from '../../store/agreementsSlice';
import { formatCompactInr, formatInr, initials } from '../../utils/currency';
import { receivedFromBorrowerOnAgreement } from '../../utils/agreementFinance';
import type { Agreement } from '../../types';
import {
  buildCollectionsTrend,
  type ChartPeriod,
} from '../../lender/utils/collectionsTrendBuckets';

const BASE_CURVE = [48, 72, 100, 168, 110, 82];

const PERIOD_TABS: { key: ChartPeriod; label: string }[] = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

function BorrowerPillRow({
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
    <View style={pillStyles.pillOuter}>
      <View style={[StyleSheet.absoluteFill, pillStyles.pillSplit]} pointerEvents="none">
        <View style={[pillStyles.pillHalf, { backgroundColor: leftTone }]} />
        <View style={[pillStyles.pillHalf, { backgroundColor: rightTone }]} />
      </View>
      <View style={pillStyles.pillInner}>
        <View style={[pillStyles.pillIconCircle, { backgroundColor: iconBg }]}>
          <Text style={pillStyles.pillIconRupee}>{'\u20B9'}</Text>
        </View>
        <Text style={pillStyles.pillLabel} numberOfLines={1}>
          {label}
        </Text>
        <Text style={pillStyles.pillValue} numberOfLines={1}>
          {value}
        </Text>
      </View>
    </View>
  );
}

function LoanFromLenderCard({ agreement, onPress }: { agreement: Agreement; onPress: () => void }) {
  const repaid = receivedFromBorrowerOnAgreement(agreement);
  const pct = agreement.principal > 0 ? Math.min(100, Math.round((repaid / agreement.principal) * 100)) : 0;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.loanCard, pressed && styles.loanCardPressed]}
      accessibilityRole="button"
      accessibilityLabel={`${agreement.title}, ${agreement.lender.name}`}
    >
      <View style={styles.loanTop}>
        <View style={styles.lenderAvatar}>
          <Text style={styles.lenderAvatarText}>{initials(agreement.lender.name)}</Text>
        </View>
        <View style={styles.loanTextCol}>
          <Text style={styles.loanTitle} numberOfLines={2}>
            {agreement.title}
          </Text>
          <Text style={styles.loanLender} numberOfLines={1}>
            Lender · {agreement.lender.name}
          </Text>
        </View>
        <StatusPill status={agreement.status} />
      </View>
      <View style={styles.loanMetaRow}>
        <View>
          <Text style={styles.loanMetaLbl}>Principal</Text>
          <Text style={styles.loanMetaVal}>{formatCompactInr(agreement.principal)}</Text>
        </View>
        <View style={styles.loanMetaRight}>
          <Text style={styles.loanMetaLbl}>Repaid</Text>
          <Text style={[styles.loanMetaVal, { color: colors.successDeep }]}>{formatCompactInr(repaid)}</Text>
        </View>
      </View>
      <View style={styles.loanTrack}>
        <View style={[styles.loanFill, { width: `${pct}%` }]} />
      </View>
      <Text style={styles.loanFoot}>{pct}% of principal recorded as accepted repayments</Text>
    </Pressable>
  );
}

export function BorrowerHomeScreen() {
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const { agreements, currentUserId } = useAppSelector(s => s);
  const [chartPeriod, setChartPeriod] = useState<ChartPeriod>('week');

  useEffect(() => {
    dispatch(applyPenaltySweep());
  }, [dispatch]);

  const parentNav = () => navigation.getParent() as { navigate: (n: string, p?: object) => void } | undefined;

  const borrowerAgreements = useMemo(
    () => agreements.filter(a => a.borrower.id === currentUserId),
    [agreements, currentUserId],
  );

  const lenderCount = useMemo(() => new Set(borrowerAgreements.map(a => a.lender.id)).size, [borrowerAgreements]);

  const stats = useMemo(() => {
    let totalPrincipal = 0;
    let paid = 0;
    let upcoming = 0;
    borrowerAgreements.forEach(a => {
      totalPrincipal += a.principal;
      paid += a.payments.filter(p => p.status === 'Accepted').reduce((s, p) => s + p.amount, 0);
      const next = a.payments.find(p => p.status === 'Pending');
      if (next) upcoming += next.amount;
    });
    const remaining = Math.max(0, totalPrincipal - paid);
    const progress = totalPrincipal > 0 ? Math.min(100, Math.round((paid / totalPrincipal) * 100)) : 0;
    return { totalPrincipal, paid, remaining, upcoming, progress };
  }, [borrowerAgreements]);

  const { chartXLabels, chartValues, chartPeakIndex, chartHeadlineTotal } = useMemo(() => {
    const { labels, buckets, peakIndex, totalInView } = buildCollectionsTrend(borrowerAgreements, chartPeriod);
    if (totalInView < 1) {
      const floor = Math.max(12000, Math.round(stats.totalPrincipal * 0.05));
      const series = BASE_CURVE.map(v => Math.round((v / 200) * floor));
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
  }, [borrowerAgreements, chartPeriod, stats.totalPrincipal]);

  const sortedLoans = useMemo(() => {
    const rank = (s: Agreement['status']) =>
      s === 'Overdue' ? 0 : s === 'Disputed' ? 1 : s === 'Active' ? 2 : 3;
    return [...borrowerAgreements].sort((a, b) => {
      const d = rank(a.status) - rank(b.status);
      if (d !== 0) return d;
      return a.title.localeCompare(b.title);
    });
  }, [borrowerAgreements]);

  const openAgreement = (agreementId: string) => {
    parentNav()?.navigate('BorrowerAgreements', { screen: 'AgreementDetail', params: { agreementId } });
  };

  const n = borrowerAgreements.length;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <TabScreenHeader title="Borrower home" variant="borrower" />

        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Your borrowing overview</Text>
          <Text style={styles.heroSub}>
            {n === 0
              ? 'No loans on file yet. When a lender adds an agreement, it will show up here.'
              : `${n} active ${n === 1 ? 'loan' : 'loans'} across ${lenderCount} ${lenderCount === 1 ? 'lender' : 'lenders'}.`}
          </Text>
        </View>

        <View style={styles.pillStack}>
          <BorrowerPillRow
            label="Total borrowed"
            value={formatInr(stats.totalPrincipal)}
            iconBg={colors.purple}
            leftTone="#F5F3FF"
            rightTone="#EDE9FE"
          />
          <BorrowerPillRow
            label="Remaining"
            value={formatInr(stats.remaining)}
            iconBg={colors.successDeep}
            leftTone="#ECFDF5"
            rightTone="#D1FAE5"
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Repayment progress</Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${stats.progress}%` }]} />
          </View>
          <Text style={styles.cardMeta}>{stats.progress}% of principal covered by accepted payments</Text>
        </View>

        <View style={styles.rowCards}>
          <View style={[styles.mini, { backgroundColor: colors.cardBlue }]}>
            <Text style={styles.miniLabel}>Paid back</Text>
            <Text style={styles.miniValue}>{formatCompactInr(stats.paid)}</Text>
          </View>
          <View style={[styles.mini, { backgroundColor: colors.pendingSoft }]}>
            <Text style={styles.miniLabel}>Next dues</Text>
            <Text style={styles.miniValue}>{formatInr(stats.upcoming)}</Text>
          </View>
        </View>

        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>Your repayments trend</Text>
          <Text style={styles.chartSubtitle}>
            Accepted payments you made, by due date, in the selected window.
          </Text>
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
                <Text style={[styles.periodChipText, chartPeriod === key && styles.periodChipTextActive]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <EarningsVsPaymentsChart
            values={chartValues}
            peakIndex={chartPeakIndex}
            xLabels={chartXLabels}
          />
        </View>

        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>Loans from your lenders</Text>
          <Text style={styles.sectionHint}>
            Each card is a borrowing; open it for schedule, proofs, and pending instalments.
          </Text>
        </View>

        {sortedLoans.length === 0 ? (
          <View style={styles.emptyLoans}>
            <Ionicons name="document-text-outline" size={36} color={colors.mutedText} />
            <Text style={styles.emptyLoansText}>No agreements yet</Text>
          </View>
        ) : (
          sortedLoans.map(a => (
            <LoanFromLenderCard key={a.id} agreement={a} onPress={() => openAgreement(a.id)} />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const pillStyles = StyleSheet.create({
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
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingBottom: 32, gap: 14 },
  hero: { gap: 6, marginTop: -4 },
  heroTitle: { fontSize: 22, fontWeight: '800', color: colors.text, letterSpacing: -0.4 },
  heroSub: { fontSize: 14, color: colors.mutedText, lineHeight: 20, fontWeight: '500' },
  pillStack: { gap: 12 },
  card: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  cardMeta: { marginTop: 8, fontSize: 13, color: colors.mutedText },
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
  rowCards: { flexDirection: 'row', gap: 12 },
  mini: {
    flex: 1,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.06)',
  },
  miniLabel: { fontSize: 11, fontWeight: '600', color: colors.mutedText, textTransform: 'uppercase' },
  miniValue: { marginTop: 8, fontSize: 18, fontWeight: '800', color: colors.text },
  chartCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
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
  sectionHead: { marginTop: 4, gap: 4 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
  sectionHint: { fontSize: 13, color: colors.mutedText, lineHeight: 18 },
  loanCard: {
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 4,
    ...Platform.select({
      ios: {
        shadowColor: colors.cardShadow,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.06,
        shadowRadius: 10,
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  loanCardPressed: { opacity: 0.96 },
  loanTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  lenderAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lenderAvatarText: { fontSize: 14, fontWeight: '800', color: colors.primary },
  loanTextCol: { flex: 1, minWidth: 0 },
  loanTitle: { fontSize: 15, fontWeight: '800', color: colors.text, lineHeight: 20 },
  loanLender: { marginTop: 4, fontSize: 13, color: colors.mutedText, fontWeight: '500' },
  loanMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  loanMetaRight: { alignItems: 'flex-end' },
  loanMetaLbl: { fontSize: 11, fontWeight: '600', color: colors.mutedText, textTransform: 'uppercase' },
  loanMetaVal: { marginTop: 4, fontSize: 16, fontWeight: '800', color: colors.text },
  loanTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: colors.surface,
    marginTop: 12,
    overflow: 'hidden',
  },
  loanFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: colors.success,
  },
  loanFoot: { marginTop: 8, fontSize: 12, color: colors.mutedText },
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
