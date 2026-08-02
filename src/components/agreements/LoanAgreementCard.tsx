import React, { useMemo, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { AppColors } from '../../theme/colors';
import { useTheme } from '../../theme';
import type { Agreement } from '../../types';
import { formatInrDetailed } from '../../utils/currency';

function displayRef(id: string): string {
  const compact = id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  if (compact.length >= 12) return `TRN${compact.slice(0, 21)}`;
  return `TRN${compact.padEnd(12, '0')}`;
}

function formatDueDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

type Props = {
  agreement: Agreement;
  /** Lender list: single primary “View Details” pill. Borrower: link + Transact. */
  variant: 'lender' | 'borrower';
  onViewDetails: () => void;
  onTransact: () => void;
  /** When set (lender list), shows a flag control that opens confirmation in the parent. */
  onLoanFlagPress?: () => void;
};

export function LoanAgreementCard({ agreement, variant, onViewDetails, onTransact, onLoanFlagPress }: Props) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeLoanAgreementCardStyles(colors), [colors]);
  const [pillW, setPillW] = useState(0);
  const btnH = 46;
  const baseId = agreement.id.replace(/[^a-z0-9]/gi, '');
  const gradDetailId = `vd-${baseId}`;
  const gradTransactId = `tg-${baseId}`;

  const { elapsedMonths, totalMonths, progress } = useMemo(() => {
    const total = Math.max(1, agreement.timelineMonths);
    const fromSchedule = agreement.scheduleInstallments?.filter(p => p.status === 'Accepted').length;
    const fromPayments = agreement.payments.filter(p => p.status === 'Accepted').length;
    let completed: number;
    if (agreement.status === 'Completed') {
      completed = total;
    } else {
      const fromApi =
        typeof agreement.completedInstallments === 'number' ? agreement.completedInstallments : 0;
      // Use the best signal so verified installments show on the bar (e.g. 1 of 2 → 50%).
      completed = Math.max(fromApi, fromSchedule ?? 0, fromPayments);
    }
    completed = Math.max(0, Math.min(completed, total));
    const p = Math.min(1, completed / total);
    return { elapsedMonths: completed, totalMonths: total, progress: p };
  }, [
    agreement.completedInstallments,
    agreement.timelineMonths,
    agreement.status,
    agreement.payments,
    agreement.scheduleInstallments,
  ]);

  const allPaid =
    agreement.status === 'Completed' || (elapsedMonths >= totalMonths && totalMonths > 0);

  const onPillLayout = (e: LayoutChangeEvent) => {
    setPillW(Math.floor(e.nativeEvent.layout.width));
  };

  const flagged = Boolean(agreement.isFlagged);

  return (
    <View
      style={[
        styles.cardShadow,
        flagged && {
          borderWidth: 2,
          borderColor: colors.warningText,
        },
      ]}
    >
      <View style={styles.cardSurface}>
        <View style={[styles.cardInner, flagged && { backgroundColor: colors.warningSoft }]}>
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <View style={styles.headerTitleText}>
                <Text style={styles.title} numberOfLines={1}>
                  {agreement.title}
                </Text>
                <Text style={styles.refId} numberOfLines={1}>
                  {displayRef(agreement.id)}
                </Text>
              </View>
              {variant === 'lender' && onLoanFlagPress ? (
                <Pressable
                  onPress={onLoanFlagPress}
                  hitSlop={10}
                  style={({ pressed }) => [styles.flagHit, pressed && { opacity: 0.85 }]}
                  accessibilityRole="button"
                  accessibilityLabel={flagged ? 'Change loan flag, loan is flagged' : 'Flag this loan'}
                >
                  <Ionicons
                    name={flagged ? 'flag' : 'flag-outline'}
                    size={22}
                    color={flagged ? colors.warningText : colors.mutedText}
                  />
                </Pressable>
              ) : null}
            </View>
          </View>
          <View style={styles.divider} />

          <View style={styles.rows}>
            <View style={styles.kvRow}>
              <Text style={styles.kLabel}>Loan amount</Text>
              <Text style={styles.kValue}>{formatInrDetailed(agreement.principal)}</Text>
            </View>
            <View style={styles.kvRow}>
              <Text style={styles.kLabel}>Rate of interest</Text>
              <Text style={styles.kValueAccent}>{agreement.interestOrProfitPercent} %</Text>
            </View>
            <View style={styles.kvRow}>
              <Text style={styles.kLabel}>Installments</Text>
              <Text style={styles.kValue}>{totalMonths}</Text>
            </View>
            {agreement.dueDate ? (
              <View style={styles.kvRow}>
                <Text style={styles.kLabel}>Due date</Text>
                <Text style={styles.kValue}>{formatDueDate(agreement.dueDate)}</Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.progressTitle}>
            {allPaid ? 'Installments completed' : 'Installment progress'}
          </Text>
          <View style={styles.track}>
            <View style={[styles.trackFill, { width: `${Math.round(progress * 100)}%` }]} />
          </View>
          <Text style={styles.progressMeta}>
            {allPaid
              ? `${elapsedMonths} of ${totalMonths} completed`
              : `${elapsedMonths} of ${totalMonths} paid`}
          </Text>

          {variant === 'lender' ? (
            <View style={styles.footerFull}>
              <View style={styles.primaryPillWrap} onLayout={onPillLayout}>
                {pillW > 0 ? (
                  <Svg width={pillW} height={btnH} style={StyleSheet.absoluteFill}>
                    <Defs>
                      <LinearGradient id={gradDetailId} x1="0" y1="0" x2="1" y2="1">
                        <Stop offset="0" stopColor={colors.transactGradientStart} />
                        <Stop offset="1" stopColor={colors.transactGradientEnd} />
                      </LinearGradient>
                    </Defs>
                    <Rect
                      x={0}
                      y={0}
                      width={pillW}
                      height={btnH}
                      rx={btnH / 2}
                      fill={`url(#${gradDetailId})`}
                    />
                  </Svg>
                ) : null}
                <Pressable
                  onPress={onViewDetails}
                  style={styles.primaryPillPress}
                  android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
                >
                  <Text style={styles.primaryPillText}>View Details</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.footer}>
              <Pressable onPress={onViewDetails} hitSlop={8} style={styles.linkHit}>
                <Text style={styles.linkText}>View Details</Text>
              </Pressable>
              <View style={styles.transactWrap} onLayout={onPillLayout}>
                {pillW > 0 ? (
                  <Svg width={pillW} height={btnH} style={StyleSheet.absoluteFill}>
                    <Defs>
                      <LinearGradient id={gradTransactId} x1="0" y1="0" x2="1" y2="1">
                        <Stop offset="0" stopColor={colors.transactGradientStart} />
                        <Stop offset="1" stopColor={colors.transactGradientEnd} />
                      </LinearGradient>
                    </Defs>
                    <Rect
                      x={0}
                      y={0}
                      width={pillW}
                      height={btnH}
                      rx={btnH / 2}
                      fill={`url(#${gradTransactId})`}
                    />
                  </Svg>
                ) : null}
                <Pressable
                  onPress={onTransact}
                  style={styles.transactPress}
                  android_ripple={{ color: 'rgba(255,255,255,0.25)' }}
                >
                  <Text style={styles.transactText}>Transact</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const R = 20;

function makeLoanAgreementCardStyles(colors: AppColors) {
  return StyleSheet.create({
  cardShadow: {
    marginBottom: 18,
    borderRadius: R,
    backgroundColor: colors.white,
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 22,
    elevation: 12,
  },
  cardSurface: {
    borderRadius: R,
    overflow: 'hidden',
    backgroundColor: colors.white,
  },
  cardInner: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 17,
    backgroundColor: colors.cardInnerTint,
  },
  header: { gap: 5 },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  headerTitleText: { flex: 1, minWidth: 0, gap: 5 },
  flagHit: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.3,
  },
  refId: {
    fontSize: 12,
    color: colors.mutedText,
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.dividerTint,
    marginTop: 14,
    marginBottom: 14,
  },
  rows: { gap: 12 },
  kvRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kLabel: {
    fontSize: 14,
    color: colors.mutedText,
    flex: 1,
    paddingRight: 10,
    fontWeight: '500',
  },
  kValue: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.valueHighlight,
    textAlign: 'right',
    maxWidth: '56%',
  },
  kValueAccent: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.cardAccentDeep,
    textAlign: 'right',
    maxWidth: '56%',
  },
  progressTitle: {
    marginTop: 18,
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
  },
  track: {
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.progressTrackBg,
    marginTop: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.progressTrackBorder,
  },
  trackFill: {
    height: '100%',
    borderRadius: 5,
    backgroundColor: colors.progressFillBright,
  },
  progressMeta: {
    marginTop: 8,
    fontSize: 12,
    color: colors.primaryMuted,
    fontWeight: '600',
    textAlign: 'right',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    gap: 12,
  },
  footerFull: {
    marginTop: 20,
    width: '100%',
  },
  primaryPillWrap: {
    width: '100%',
    minHeight: 46,
    borderRadius: 23,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: colors.transactGradientEnd,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  primaryPillPress: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPillText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  linkHit: { justifyContent: 'center', paddingVertical: 10, paddingRight: 4 },
  linkText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.linkGoldBright,
  },
  transactWrap: {
    flex: 1,
    minHeight: 46,
    borderRadius: 23,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: colors.transactGradientEnd,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  transactPress: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  transactText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  });
}
