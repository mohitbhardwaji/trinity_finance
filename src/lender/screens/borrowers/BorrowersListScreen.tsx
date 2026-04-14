import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { setBorrowerFlag, setBorrowerTrustLevel } from '../../../store/agreementsSlice';
import type { Agreement } from '../../../types';
import type { LenderBorrowersStackParamList } from '../../navigation/types';
import { sharedStyles } from '../../../styles/sharedStyles';
import { colors } from '../../../theme';
import { formatCompactInr, initials } from '../../../utils/currency';
import { receivedFromBorrowerOnAgreement } from '../../../utils/agreementFinance';
import {
  BORROWER_TRUST_LEVELS,
  TRUST_LEVEL_COLORS,
  TRUST_LEVEL_LABELS,
  normalizeBorrowerTrustLevel,
} from '../../../utils/borrowerTrust';

type Nav = NativeStackNavigationProp<LenderBorrowersStackParamList, 'BorrowersList'>;

type BorrowerAggregate = {
  id: string;
  name: string;
  phone: string;
  total: number;
  active: number;
  closed: number;
  overdue: number;
  disputed: number;
  totalPrincipal: number;
  totalReceived: number;
  agreementsWithPendingPayment: number;
};

function aggregateForBorrower(agreements: Agreement[]): Omit<BorrowerAggregate, 'id' | 'name' | 'phone'> {
  let active = 0;
  let closed = 0;
  let overdue = 0;
  let disputed = 0;
  let totalPrincipal = 0;
  let totalReceived = 0;
  let agreementsWithPendingPayment = 0;

  agreements.forEach(a => {
    totalPrincipal += a.principal;
    totalReceived += receivedFromBorrowerOnAgreement(a);
    if (a.status === 'Active') active += 1;
    else if (a.status === 'Completed') closed += 1;
    else if (a.status === 'Overdue') overdue += 1;
    else if (a.status === 'Disputed') disputed += 1;

    if (a.payments.some(p => p.status === 'Pending')) {
      agreementsWithPendingPayment += 1;
    }
  });

  return {
    total: agreements.length,
    active,
    closed,
    overdue,
    disputed,
    totalPrincipal,
    totalReceived,
    agreementsWithPendingPayment,
  };
}

function StatChip({
  label,
  value,
  tone = 'neutral',
}: {
  label: string;
  value: number;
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
    <View style={[styles.statChip, { backgroundColor: bg }]}>
      <Text style={[styles.statChipValue, { color: fg }]}>{value}</Text>
      <Text style={[styles.statChipLabel, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function BorrowersListScreen() {
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const { agreements, currentUserId, borrowerLens } = useAppSelector(s => s);
  const [trustModal, setTrustModal] = useState<{ id: string; name: string } | null>(null);

  const { borrowerRows, portfolio } = useMemo(() => {
    const byBorrower = new Map<string, Agreement[]>();
    agreements.forEach(a => {
      if (a.lender.id !== currentUserId) return;
      const id = a.borrower.id;
      const list = byBorrower.get(id) ?? [];
      list.push(a);
      byBorrower.set(id, list);
    });

    const rows: BorrowerAggregate[] = [];
    let portfolioTotalAgreements = 0;
    let portfolioActive = 0;
    let portfolioClosed = 0;
    let portfolioPrincipal = 0;
    let portfolioReceived = 0;

    byBorrower.forEach((list, id) => {
      const first = list[0].borrower;
      const agg = aggregateForBorrower(list);
      rows.push({
        id,
        name: first.name,
        phone: first.phone,
        ...agg,
      });
      portfolioTotalAgreements += agg.total;
      portfolioActive += agg.active;
      portfolioClosed += agg.closed;
      portfolioPrincipal += agg.totalPrincipal;
      portfolioReceived += agg.totalReceived;
    });

    rows.sort((a, b) => b.totalPrincipal - a.totalPrincipal);

    return {
      borrowerRows: rows,
      portfolio: {
        borrowerCount: rows.length,
        totalAgreements: portfolioTotalAgreements,
        active: portfolioActive,
        closed: portfolioClosed,
        totalPrincipal: portfolioPrincipal,
        totalReceived: portfolioReceived,
      },
    };
  }, [agreements, currentUserId]);

  const modalLens = trustModal ? borrowerLens[trustModal.id] : undefined;
  const modalTrust = normalizeBorrowerTrustLevel(modalLens?.trustLevel);
  const modalFlagged = modalLens?.flagged ?? false;

  const closeTrustModal = () => setTrustModal(null);

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView
        style={sharedStyles.screen}
        contentContainerStyle={[sharedStyles.listContent, { paddingTop: 12 }]}
        showsVerticalScrollIndicator={false}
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

        {borrowerRows.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="people-outline" size={40} color={colors.mutedText} />
            <Text style={styles.emptyTitle}>No borrowers yet</Text>
            <Text style={styles.emptySub}>Create an agreement to add someone here.</Text>
          </View>
        ) : (
          borrowerRows.map(b => {
            const flagged = borrowerLens[b.id]?.flagged ?? false;
            const trustLevel = normalizeBorrowerTrustLevel(borrowerLens[b.id]?.trustLevel);
            const trustColor = TRUST_LEVEL_COLORS[trustLevel];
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
                    onPress={() => setTrustModal({ id: b.id, name: b.name })}
                  >
                    <Ionicons
                      name={flagged ? 'flag' : 'flag-outline'}
                      size={20}
                      color={flagged ? colors.danger : trustColor}
                    />
                  </Pressable>
                  <Ionicons name="chevron-forward" size={20} color={colors.mutedText} />
                </View>

                <View style={styles.statsRow}>
                  <StatChip label="Active" value={b.active} tone="success" />
                  <StatChip label="Total" value={b.total} tone="neutral" />
                  <StatChip label="Closed" value={b.closed} tone="muted" />
                  <StatChip label="Overdue" value={b.overdue} tone="danger" />
                  {b.disputed > 0 ? (
                    <StatChip label="Disputed" value={b.disputed} tone="warning" />
                  ) : null}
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
                    <Text style={styles.detailValue}>{b.agreementsWithPendingPayment}</Text>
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
      </ScrollView>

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
            <Text style={trustModalStyles.hint}>Pick a colour band for this borrower.</Text>
            <View style={trustModalStyles.colorGrid}>
              {BORROWER_TRUST_LEVELS.map(level => {
                const selected = trustModal != null && modalTrust === level;
                return (
                  <Pressable
                    key={level}
                    style={[
                      trustModalStyles.colorOption,
                      selected && trustModalStyles.colorOptionSelected,
                    ]}
                    onPress={() => {
                      if (!trustModal) return;
                      dispatch(setBorrowerTrustLevel({ borrowerId: trustModal.id, trustLevel: level }));
                      closeTrustModal();
                    }}
                  >
                    <View style={[trustModalStyles.swatch, { backgroundColor: TRUST_LEVEL_COLORS[level] }]} />
                    <Text style={[trustModalStyles.colorLabel, selected && trustModalStyles.colorLabelSelected]}>
                      {TRUST_LEVEL_LABELS[level]}
                    </Text>
                  </Pressable>
                );
              })}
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

const styles = StyleSheet.create({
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

const trustModalStyles = StyleSheet.create({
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
  colorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  colorOption: {
    width: '30%',
    minWidth: 92,
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  colorOptionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    marginBottom: 6,
    borderWidth: 2,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  colorLabel: { fontSize: 12, fontWeight: '700', color: colors.mutedText },
  colorLabelSelected: { color: colors.primary },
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
});
