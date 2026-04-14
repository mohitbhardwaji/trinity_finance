import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { EarningsVsPaymentsChart } from '../../../components/dashboard/EarningsVsPaymentsChart';
import { StatusPill } from '../../../components/StatusPill';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import {
  setBorrowerTrustLevel,
  toggleBorrowerFlag,
} from '../../../store/agreementsSlice';
import { sharedStyles } from '../../../styles/sharedStyles';
import { colors } from '../../../theme';
import { formatCompactInr, formatInr, initials } from '../../../utils/currency';
import { receivedFromBorrowerOnAgreement } from '../../../utils/agreementFinance';
import {
  BORROWER_TRUST_LEVELS,
  TRUST_LEVEL_COLORS,
  TRUST_LEVEL_LABELS,
  normalizeBorrowerTrustLevel,
} from '../../../utils/borrowerTrust';
import type { LenderBorrowersStackParamList } from '../../navigation/types';

const BASE_BORROWER_CURVE = [44, 68, 96, 152, 104, 76];

function monSatIndexFromDate(isoDate: string): number | null {
  const d = new Date(isoDate);
  const dow = d.getDay();
  if (dow >= 1 && dow <= 6) return dow - 1;
  return null;
}

type RouteProps = RouteProp<LenderBorrowersStackParamList, 'BorrowerDashboard'>;

export function BorrowerDashboardScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProps>();
  const dispatch = useAppDispatch();
  const { borrowerId, borrowerName } = route.params;
  const { agreements, currentUserId, borrowerLens } = useAppSelector(s => s);

  const lens = useMemo(() => {
    const raw = borrowerLens[borrowerId];
    return {
      flagged: raw?.flagged ?? false,
      trustLevel: normalizeBorrowerTrustLevel(raw?.trustLevel),
    };
  }, [borrowerLens, borrowerId]);

  const list = useMemo(
    () =>
      agreements.filter(a => a.lender.id === currentUserId && a.borrower.id === borrowerId),
    [agreements, currentUserId, borrowerId],
  );

  const profile = useMemo(() => {
    const first = list[0]?.borrower;
    return {
      phone: first?.phone ?? '—',
      initials: initials(borrowerName),
    };
  }, [list, borrowerName]);

  const stats = useMemo(() => {
    let principal = 0;
    let received = 0;
    let active = 0;
    let overdue = 0;
    list.forEach(a => {
      principal += a.principal;
      received += receivedFromBorrowerOnAgreement(a);
      if (a.status === 'Active') active += 1;
      if (a.status === 'Overdue') overdue += 1;
    });
    return { principal, received, active, overdue, count: list.length };
  }, [list]);

  const { chartValues, peakIndex } = useMemo(() => {
    const bucket = [0, 0, 0, 0, 0, 0];
    list.forEach(a => {
      a.payments
        .filter(p => p.status === 'Accepted')
        .forEach(p => {
          const idx = monSatIndexFromDate(p.dueDate);
          if (idx != null) bucket[idx] += p.amount;
        });
    });
    const sumAccepted = bucket.reduce((s, v) => s + v, 0);
    let series: number[];
    if (sumAccepted < 1) {
      const scale = Math.min(1.12, 0.38 + stats.principal / 420000);
      series = BASE_BORROWER_CURVE.map(v => Math.round(v * scale));
    } else {
      const maxB = Math.max(...bucket, 1);
      series = bucket.map(v => Math.round(28 + (v / maxB) * 165));
    }
    const peakIdx = series.reduce((best, v, i, arr) => (v > arr[best] ? i : best), 0);
    return { chartValues: series, peakIndex: peakIdx };
  }, [list, stats.principal]);

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView
        style={sharedStyles.screen}
        contentContainerStyle={[sharedStyles.listContent, styles.scrollPad]}
        showsVerticalScrollIndicator={false}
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
          <View style={styles.trustChips}>
            {BORROWER_TRUST_LEVELS.map(key => {
              const on = lens.trustLevel === key;
              return (
                <Pressable
                  key={key}
                  style={[styles.trustChip, on && styles.trustChipOn]}
                  onPress={() => dispatch(setBorrowerTrustLevel({ borrowerId, trustLevel: key }))}
                >
                  <View style={[styles.trustDot, { backgroundColor: TRUST_LEVEL_COLORS[key] }]} />
                  <Text style={[styles.trustChipTxt, on && styles.trustChipTxtOn]}>
                    {TRUST_LEVEL_LABELS[key]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Pressable
          style={[styles.flagRow, lens.flagged && styles.flagRowOn]}
          onPress={() => dispatch(toggleBorrowerFlag({ borrowerId }))}
        >
          <Ionicons
            name={lens.flagged ? 'flag' : 'flag-outline'}
            size={22}
            color={lens.flagged ? colors.danger : colors.mutedText}
          />
          <View style={styles.flagTextCol}>
            <Text style={styles.flagTitle}>{lens.flagged ? 'Flagged' : 'Flag for review'}</Text>
            <Text style={styles.flagSub}>
              {lens.flagged ? 'Visible on the borrowers list until cleared.' : 'Tap to mark this borrower.'}
            </Text>
          </View>
        </Pressable>

        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>Repayments trend</Text>
          <Text style={styles.chartSubtitle}>
            Accepted payments by weekday for this borrower (sample curve when empty).
          </Text>
          <EarningsVsPaymentsChart values={chartValues} maxY={200} peakIndex={peakIndex} />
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
        </View>

        <Text style={styles.sectionTitle}>All borrowings</Text>
        <Text style={styles.sectionHint}>Scroll this list to see every loan with this borrower.</Text>

        <View style={styles.listShell}>
          <ScrollView
            nestedScrollEnabled
            showsVerticalScrollIndicator
            contentContainerStyle={styles.innerList}
          >
            {list.length === 0 ? (
              <Text style={styles.empty}>No agreements yet.</Text>
            ) : (
              list.map(a => (
                <Pressable
                  key={a.id}
                  style={sharedStyles.agreementCard}
                  onPress={() =>
                    navigation.getParent()?.navigate('LenderAgreements', {
                      screen: 'AgreementDetail',
                      params: { agreementId: a.id },
                    })
                  }
                >
                  <View style={sharedStyles.between}>
                    <Text style={sharedStyles.agreementTitle} numberOfLines={1}>
                      {a.title}
                    </Text>
                    <StatusPill status={a.status} />
                  </View>
                  <Text style={sharedStyles.metaText}>
                    {formatInr(a.principal)} • {a.model}
                  </Text>
                </Pressable>
              ))
            )}
          </ScrollView>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
  trustChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  trustChip: {
    minWidth: '30%',
    flexGrow: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
  },
  trustDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.08)',
  },
  trustChipOn: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  trustChipTxt: { fontSize: 13, fontWeight: '700', color: colors.mutedText },
  trustChipTxtOn: { color: colors.primary },
  flagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    marginBottom: 14,
  },
  flagRowOn: {
    borderColor: 'rgba(220,90,90,0.35)',
    backgroundColor: colors.dangerSoft,
  },
  flagTextCol: { flex: 1, minWidth: 0 },
  flagTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  flagSub: { fontSize: 12, color: colors.mutedText, marginTop: 4, lineHeight: 17 },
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
  miniStats: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  mini: {
    flex: 1,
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
});
