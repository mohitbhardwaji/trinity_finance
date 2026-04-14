import React, { useMemo, useState } from 'react';
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useRoute } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { reviewPayment, revertLatestAcceptedPayment } from '../../store/agreementsSlice';
import { formatInr } from '../../utils/currency';
import { StatusPill } from '../../components/StatusPill';
import { sharedStyles } from '../../styles/sharedStyles';
import { colors } from '../../theme';
import type { AgreementFlowParamList } from '../../navigation/AgreementFlowParamList';
import type { Agreement, PaymentItem } from '../../types';

/** User must type this phrase (case-insensitive) to enable revert. */
const REVERT_CONFIRM_PHRASE = 'confirm revert';

function formatScheduleDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function openProof(uri: string) {
  const trimmed = uri.trim();
  if (!trimmed) return;
  const url = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  void Linking.openURL(url).catch(() => {});
}

function addMonthsFromDate(base: Date, monthsToAdd: number): Date {
  const d = new Date(base.getTime());
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + monthsToAdd);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return d;
}

function latestAcceptedPayment(payments: PaymentItem[]): PaymentItem | null {
  const accepted = payments.filter(p => p.status === 'Accepted');
  if (accepted.length === 0) return null;
  return accepted.reduce((a, b) =>
    new Date(a.dueDate).getTime() >= new Date(b.dueDate).getTime() ? a : b,
  );
}

function paymentDueInMonth(paymentDueIso: string, slotMonth: Date): boolean {
  const p = new Date(paymentDueIso);
  return (
    !Number.isNaN(p.getTime()) &&
    p.getFullYear() === slotMonth.getFullYear() &&
    p.getMonth() === slotMonth.getMonth()
  );
}

function TenureStarTimeline({ agreement, payments }: { agreement: Agreement; payments: PaymentItem[] }) {
  const slots = useMemo(() => {
    const start = new Date(agreement.createdAt);
    if (Number.isNaN(start.getTime())) {
      return [];
    }
    const n = Math.max(1, Math.min(agreement.timelineMonths, 60));
    return Array.from({ length: n }, (_, i) => {
      const slotMonth = addMonthsFromDate(start, i);
      const inMonth = payments.filter(p => paymentDueInMonth(p.dueDate, slotMonth));
      const hasAccepted = inMonth.some(p => p.status === 'Accepted');
      const hasPending = inMonth.some(p => p.status === 'Pending');
      const hasRejected = inMonth.some(p => p.status === 'Rejected');
      let starName: 'star' | 'star-half' | 'star-outline' = 'star-outline';
      let starColor = colors.border;
      if (hasAccepted) {
        starName = 'star';
        starColor = colors.primary;
      } else if (hasPending) {
        starName = 'star-half';
        starColor = colors.warningText;
      } else if (hasRejected) {
        starName = 'star-outline';
        starColor = colors.danger;
      }
      const monthShort = slotMonth.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      return { i, starName, starColor, monthShort, hasAccepted, hasPending, hasRejected, inMonth };
    });
  }, [agreement.createdAt, agreement.timelineMonths, payments]);

  if (slots.length === 0) {
    return null;
  }

  const n = slots.length;

  return (
    <View style={tenureStyles.card}>
      <Text style={tenureStyles.title}>Tenure timeline</Text>
      <Text style={tenureStyles.sub}>
        {n} month tenure from {formatScheduleDate(agreement.createdAt)}. Filled stars = received; half = awaiting you.
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={tenureStyles.starScroll}
        nestedScrollEnabled
      >
        {slots.map((slot, idx) => (
          <View key={slot.i} style={tenureStyles.starSlotWrap}>
            {idx > 0 ? <View style={tenureStyles.starConnector} /> : null}
            <View style={tenureStyles.starSlot}>
              <Ionicons name={slot.starName} size={26} color={slot.starColor} />
              <Text style={tenureStyles.starMonthNum}>Month {slot.i + 1}</Text>
              <Text style={tenureStyles.starMonthLbl}>{slot.monthShort}</Text>
              {slot.inMonth.length > 0 ? (
                <Text style={tenureStyles.starHint} numberOfLines={2}>
                  {slot.hasAccepted
                    ? 'Received'
                    : slot.hasPending
                      ? 'Awaiting receipt'
                      : slot.hasRejected
                        ? 'Review needed'
                        : ''}
                </Text>
              ) : (
                <Text style={tenureStyles.starHintMuted}>No instalment</Text>
              )}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function HorizontalAgreementStepper({
  lenderDone,
  timelineDone,
  borrowerDone,
  borrowerLabel,
}: {
  lenderDone: boolean;
  timelineDone: boolean;
  borrowerDone: boolean;
  borrowerLabel: string;
}) {
  const steps = [
    { key: 'lender', label: 'Lender', done: lenderDone },
    { key: 'timeline', label: 'Timeline', done: timelineDone },
    { key: 'borrower', label: borrowerLabel, done: borrowerDone },
  ] as const;

  return (
    <View style={stepperStyles.wrap}>
      {steps.map((step, i) => (
        <React.Fragment key={step.key}>
          {i > 0 ? (
            <View
              style={[
                stepperStyles.segment,
                steps[i - 1].done && step.done ? stepperStyles.segmentDone : stepperStyles.segmentPending,
              ]}
            />
          ) : null}
          <View style={stepperStyles.stepCol}>
            <View style={[stepperStyles.stepCircle, step.done && stepperStyles.stepCircleDone]}>
              {step.done ? (
                <Ionicons name="checkmark" size={16} color={colors.white} />
              ) : (
                <View style={stepperStyles.stepCircleInner} />
              )}
            </View>
            <Text style={[stepperStyles.stepLabel, step.done && stepperStyles.stepLabelDone]} numberOfLines={1}>
              {step.label}
            </Text>
          </View>
        </React.Fragment>
      ))}
    </View>
  );
}

function PaymentScheduleRow({
  payment,
  index,
  total,
  agreementId,
  borrowerId,
  youAreLender,
}: {
  payment: PaymentItem;
  index: number;
  total: number;
  agreementId: string;
  borrowerId: string;
  youAreLender: boolean;
}) {
  const dispatch = useAppDispatch();
  const isLast = index === total - 1;
  const done = payment.status === 'Accepted';
  const rejected = payment.status === 'Rejected';
  const lineColor = done ? colors.primary : colors.border;
  const hasProof = Boolean(payment.proofUri?.trim());
  const canMarkReceived =
    youAreLender && payment.status === 'Pending' && payment.submittedBy === borrowerId;

  const onMarkReceived = () => {
    dispatch(reviewPayment({ agreementId, paymentId: payment.id, decision: 'Accepted' }));
  };

  return (
    <View style={payRowStyles.row}>
      <View style={payRowStyles.rail}>
        <View
          style={[
            payRowStyles.node,
            done && payRowStyles.nodeDone,
            rejected && payRowStyles.nodeRejected,
            !done && !rejected && payRowStyles.nodePending,
          ]}
        >
          {done ? <Ionicons name="checkmark" size={14} color={colors.white} /> : null}
          {rejected ? <Ionicons name="close" size={14} color={colors.white} /> : null}
        </View>
        {!isLast ? <View style={[payRowStyles.connector, { backgroundColor: lineColor }]} /> : null}
      </View>

      <View style={[payRowStyles.body, !isLast && payRowStyles.bodyBorder]}>
        <View style={payRowStyles.titleRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={payRowStyles.payTitle}>Payment {index + 1}</Text>
            <Text style={payRowStyles.payDate}>{formatScheduleDate(payment.dueDate)}</Text>
          </View>
          <Text style={payRowStyles.payAmount}>{formatInr(payment.amount)}</Text>
        </View>

        <View style={payRowStyles.detailBlock}>
          <Text style={payRowStyles.detailLine}>
            <Text style={payRowStyles.detailKey}>Method </Text>
            <Text style={payRowStyles.detailVal}>{payment.method?.trim() || '—'}</Text>
          </Text>
          {!hasProof ? <Text style={payRowStyles.detailMuted}>No proof attached</Text> : null}
          {payment.note?.trim() ? (
            <View style={payRowStyles.remarkBox}>
              <Text style={payRowStyles.remarkLabel}>Remark</Text>
              <Text style={payRowStyles.remarkText}>{payment.note.trim()}</Text>
            </View>
          ) : null}
        </View>

        <View style={payRowStyles.actionRow}>
          {hasProof ? (
            <Pressable
              onPress={() => openProof(payment.proofUri!)}
              style={({ pressed }) => [payRowStyles.btnProof, pressed && payRowStyles.btnPressed]}
            >
              <Ionicons name="document-text-outline" size={18} color={colors.primary} />
              <Text style={payRowStyles.btnProofText}>View proof document</Text>
            </Pressable>
          ) : null}
          {canMarkReceived ? (
            <Pressable
              onPress={onMarkReceived}
              style={({ pressed }) => [payRowStyles.btnReceived, pressed && payRowStyles.btnPressed]}
            >
              <Ionicons name="checkmark-circle-outline" size={18} color={colors.white} />
              <Text style={payRowStyles.btnReceivedText}>Mark as received</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={payRowStyles.pillRow}>
          <StatusPill status={payment.status === 'Accepted' ? 'Received' : payment.status} />
        </View>
      </View>
    </View>
  );
}

export function AgreementDetailScreen() {
  const route = useRoute<RouteProp<AgreementFlowParamList, 'AgreementDetail'>>();
  const { agreementId } = route.params;
  const dispatch = useAppDispatch();
  const { agreements, currentUserId } = useAppSelector(s => s);
  const agreement = agreements.find(a => a.id === agreementId);
  const [revertModalOpen, setRevertModalOpen] = useState(false);
  const [revertConfirmInput, setRevertConfirmInput] = useState('');

  const sortedPayments = useMemo(() => {
    if (!agreement) return [];
    return [...agreement.payments].sort(
      (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime(),
    );
  }, [agreement]);

  if (!agreement) {
    return (
      <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
        <View style={[sharedStyles.screenCenter, { flex: 1 }]}>
          <Text style={sharedStyles.metaText}>Agreement not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const youAreLender = agreement.lender.id === currentUserId;
  const counterparty = youAreLender ? agreement.borrower : agreement.lender;
  const paidTotal = agreement.payments.filter(p => p.status === 'Accepted').reduce((s, p) => s + p.amount, 0);
  const nextPending = agreement.payments.find(p => p.status === 'Pending');

  const borrowerShort = agreement.borrower.name.split(/\s+/)[0] ?? 'Borrower';
  const lenderDone = agreement.acceptedByBoth;
  const timelineDone = agreement.payments.length > 0;
  const borrowerDone =
    agreement.payments.length > 0 &&
    agreement.payments.every(p => p.status === 'Accepted') &&
    agreement.status !== 'Disputed';

  const dial = () => {
    const raw = counterparty.phone.replace(/\s/g, '');
    void Linking.openURL(`tel:${raw}`);
  };

  const hasCollateral = Boolean(agreement.collateral?.trim());
  const collateralPrimary = agreement.collateral?.split('\n')[0]?.trim() || 'None specified';
  const collateralTag =
    agreement.collateral && agreement.collateral.includes('\n')
      ? agreement.collateral.split('\n')[1]?.trim()
      : undefined;

  const latestReceived = latestAcceptedPayment(sortedPayments);
  const canRevertLatestReceived =
    youAreLender && latestReceived != null && agreement.status !== 'Disputed';

  const revertPhraseMatches =
    revertConfirmInput.trim().toLowerCase() === REVERT_CONFIRM_PHRASE.toLowerCase();

  const openRevertModal = () => {
    setRevertConfirmInput('');
    setRevertModalOpen(true);
  };

  const closeRevertModal = () => {
    setRevertModalOpen(false);
    setRevertConfirmInput('');
  };

  const submitRevertFromModal = () => {
    if (!revertPhraseMatches || !latestReceived) return;
    dispatch(revertLatestAcceptedPayment({ agreementId: agreement.id }));
    closeRevertModal();
  };

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView style={sharedStyles.screen} contentContainerStyle={sharedStyles.listContent}>
        <View style={sharedStyles.cardElevated}>
          <Text style={sharedStyles.sectionTitle}>Parties</Text>
          <Text style={sharedStyles.metaText}>
            {agreement.lender.name} (Lender) and {agreement.borrower.name} (Borrower).
          </Text>
          <Text style={sharedStyles.metaText}>You are the {youAreLender ? 'lender' : 'borrower'}.</Text>
          <Text style={sharedStyles.metaStrong}>Model: {agreement.model}</Text>
          <Pressable style={detailStyles.callRow} onPress={dial}>
            <Ionicons name="call-outline" size={20} color={colors.primary} />
            <Text style={detailStyles.callText}>Call {counterparty.name}</Text>
            <Text style={sharedStyles.metaText}>{counterparty.phone}</Text>
          </Pressable>
        </View>

        <View style={sharedStyles.cardElevated}>
          <Text style={sharedStyles.sectionTitle}>Amounts</Text>
          <Text style={sharedStyles.metaText}>Principal {formatInr(agreement.principal)}</Text>
          <Text style={sharedStyles.metaText}>Total paid (accepted) {formatInr(paidTotal)}</Text>
          <Text style={sharedStyles.metaStrong}>
            Remaining principal (approx.) {formatInr(Math.max(0, agreement.principal - paidTotal))}
          </Text>
        </View>

        <View style={sharedStyles.cardElevated}>
          <Text style={sharedStyles.metaText} numberOfLines={2}>
            Agreement from {formatScheduleDate(agreement.createdAt)} · {agreement.timelineMonths} months · Penalty{' '}
            {agreement.penaltyPercent}%
          </Text>
          <HorizontalAgreementStepper
            lenderDone={lenderDone}
            timelineDone={timelineDone}
            borrowerDone={borrowerDone}
            borrowerLabel={borrowerShort}
          />
        </View>

        <TenureStarTimeline agreement={agreement} payments={sortedPayments} />

        <View style={styles.scheduleCard}>
          <View style={styles.scheduleHeader}>
            <Text style={styles.scheduleTitle}>Payment schedule</Text>
            <StatusPill status={agreement.status} />
          </View>
          {nextPending ? (
            <Text style={styles.nextDueHint}>
              Next due {formatInr(nextPending.amount)} on {formatScheduleDate(nextPending.dueDate)}
            </Text>
          ) : null}
          {canRevertLatestReceived && latestReceived ? (
            <Pressable
              onPress={openRevertModal}
              style={({ pressed }) => [styles.revertBtn, pressed && payRowStyles.btnPressed]}
            >
              <Ionicons name="arrow-undo-outline" size={18} color={colors.danger} />
              <Text style={styles.revertBtnText}>Revert latest received</Text>
            </Pressable>
          ) : null}
          {sortedPayments.length === 0 ? (
            <Text style={sharedStyles.metaText}>No instalments recorded yet.</Text>
          ) : (
            <View style={styles.scheduleScrollShell}>
              <ScrollView
                nestedScrollEnabled
                showsVerticalScrollIndicator
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.scheduleScrollContent}
              >
                {sortedPayments.map((p, i) => (
                  <PaymentScheduleRow
                    key={p.id}
                    payment={p}
                    index={i}
                    total={sortedPayments.length}
                    agreementId={agreement.id}
                    borrowerId={agreement.borrower.id}
                    youAreLender={youAreLender}
                  />
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        <View style={styles.collateralCard}>
          <View style={styles.scheduleHeader}>
            <Text style={styles.scheduleTitle}>Collateral</Text>
            <StatusPill status={agreement.status} />
          </View>
          <View style={styles.collateralRow}>
            <View style={styles.collateralIcon}>
              <Ionicons name="folder-outline" size={22} color={colors.mutedText} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.collateralName} numberOfLines={2}>
                {collateralPrimary}
              </Text>
              {collateralTag ? (
                <View style={styles.collateralTag}>
                  <Text style={styles.collateralTagText}>{collateralTag}</Text>
                </View>
              ) : null}
            </View>
            {hasCollateral ? <Text style={styles.collateralAmount}>{formatInr(agreement.principal)}</Text> : null}
          </View>
          {hasCollateral ? (
            <Text style={styles.collateralFoot}>Principal covered under this agreement</Text>
          ) : (
            <Text style={styles.collateralFoot}>Add collateral details when you formalize security.</Text>
          )}
        </View>
      </ScrollView>

      <Modal
        visible={revertModalOpen}
        transparent
        animationType="fade"
        onRequestClose={closeRevertModal}
      >
        <View style={revertModalStyles.root}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={closeRevertModal}
            accessibilityLabel="Close revert dialog"
          />
          <View style={revertModalStyles.card}>
            <View style={revertModalStyles.cardHeader}>
              <View style={revertModalStyles.iconWrap}>
                <Ionicons name="warning-outline" size={22} color={colors.danger} />
              </View>
              <Text style={revertModalStyles.title}>Revert this payment?</Text>
            </View>
            {latestReceived ? (
              <Text style={revertModalStyles.body}>
                This undoes “received” for{' '}
                <Text style={revertModalStyles.bodyStrong}>{formatInr(latestReceived.amount)}</Text> due{' '}
                <Text style={revertModalStyles.bodyStrong}>{formatScheduleDate(latestReceived.dueDate)}</Text>.
                The instalment will return to pending.
              </Text>
            ) : null}
            <Text style={revertModalStyles.instruction}>
              Type <Text style={revertModalStyles.phraseHint}>{REVERT_CONFIRM_PHRASE}</Text> to confirm.
            </Text>
            <TextInput
              style={revertModalStyles.input}
              value={revertConfirmInput}
              onChangeText={setRevertConfirmInput}
              placeholder={REVERT_CONFIRM_PHRASE}
              placeholderTextColor={colors.mutedText}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="off"
              keyboardType="default"
            />
            <View style={revertModalStyles.actions}>
              <Pressable
                onPress={closeRevertModal}
                style={({ pressed }) => [revertModalStyles.btnSecondary, pressed && payRowStyles.btnPressed]}
              >
                <Text style={revertModalStyles.btnSecondaryText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={submitRevertFromModal}
                disabled={!revertPhraseMatches}
                style={({ pressed }) => [
                  revertModalStyles.btnDanger,
                  !revertPhraseMatches && revertModalStyles.btnDangerDisabled,
                  pressed && revertPhraseMatches && payRowStyles.btnPressed,
                ]}
              >
                <Text
                  style={[
                    revertModalStyles.btnDangerText,
                    !revertPhraseMatches && revertModalStyles.btnDangerTextDisabled,
                  ]}
                >
                  Revert payment
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const detailStyles = StyleSheet.create({
  callRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
  },
  callText: { fontSize: 15, fontWeight: '700', color: colors.primary, flex: 1 },
});

const stepperStyles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingHorizontal: 4,
  },
  stepCol: { alignItems: 'center', maxWidth: 88, flexShrink: 0 },
  stepCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleDone: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  stepCircleInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.border,
  },
  stepLabel: {
    marginTop: 6,
    fontSize: 11,
    fontWeight: '600',
    color: colors.mutedText,
    textAlign: 'center',
  },
  stepLabelDone: { color: colors.text },
  segment: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    marginTop: 15,
    marginHorizontal: 4,
    minWidth: 12,
  },
  segmentDone: { backgroundColor: colors.primary },
  segmentPending: { backgroundColor: colors.border },
});

const payRowStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch' },
  rail: { width: 28, alignItems: 'center' },
  node: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  nodePending: { borderColor: colors.border, backgroundColor: colors.white },
  nodeRejected: { backgroundColor: colors.danger, borderColor: colors.danger },
  connector: { width: 3, flex: 1, minHeight: 24, marginTop: 2, marginBottom: 2, borderRadius: 2 },
  body: { flex: 1, paddingBottom: 16, paddingLeft: 6 },
  bodyBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  payTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  payDate: { fontSize: 13, color: colors.mutedText, marginTop: 3 },
  payAmount: { fontSize: 15, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
  detailBlock: { marginTop: 10, gap: 6 },
  detailLine: { fontSize: 13, lineHeight: 19 },
  detailKey: { color: colors.mutedText, fontWeight: '600' },
  detailVal: { color: colors.text, fontWeight: '600' },
  detailMuted: { fontSize: 12, color: colors.mutedText, fontStyle: 'italic' },
  actionRow: { marginTop: 12, gap: 8 },
  btnProof: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.white,
  },
  btnProofText: { fontSize: 14, fontWeight: '700', color: colors.primary },
  btnReceived: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.pistaDeep,
  },
  btnReceivedText: { fontSize: 14, fontWeight: '700', color: colors.white },
  btnPressed: { opacity: 0.88 },
  remarkBox: {
    marginTop: 4,
    padding: 10,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  remarkLabel: { fontSize: 10, fontWeight: '800', color: colors.mutedText, textTransform: 'uppercase' },
  remarkText: { fontSize: 13, color: colors.text, marginTop: 4, lineHeight: 19 },
  pillRow: { marginTop: 10, alignSelf: 'flex-start' },
});

const styles = StyleSheet.create({
  scheduleCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.cardShadow,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  scheduleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  scheduleTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  nextDueHint: { fontSize: 12, color: colors.mutedText, marginBottom: 8 },
  revertBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(220,90,90,0.45)',
    backgroundColor: colors.dangerSoft,
  },
  revertBtnText: { fontSize: 14, fontWeight: '700', color: colors.danger },
  scheduleScrollShell: {
    maxHeight: 440,
    marginTop: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  scheduleScrollContent: { paddingVertical: 8, paddingHorizontal: 4, paddingBottom: 12 },
  collateralCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.cardShadow,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  collateralRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  collateralIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  collateralName: { fontSize: 16, fontWeight: '800', color: colors.text },
  collateralTag: {
    alignSelf: 'flex-start',
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  collateralTagText: { fontSize: 11, fontWeight: '600', color: colors.mutedText },
  collateralAmount: { fontSize: 15, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
  collateralFoot: { fontSize: 11, color: colors.mutedText, marginTop: 10 },
});

const revertModalStyles = StyleSheet.create({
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
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.15,
    shadowRadius: 24,
    elevation: 8,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, fontSize: 18, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  body: { fontSize: 14, color: colors.mutedText, lineHeight: 21, marginBottom: 14 },
  bodyStrong: { fontWeight: '800', color: colors.text },
  instruction: { fontSize: 13, color: colors.text, fontWeight: '600', marginBottom: 8 },
  phraseHint: { fontWeight: '800', color: colors.primary },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.surface,
    marginBottom: 18,
  },
  actions: { flexDirection: 'row', gap: 10 },
  btnSecondary: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.white,
    alignItems: 'center',
  },
  btnSecondaryText: { fontSize: 15, fontWeight: '700', color: colors.text },
  btnDanger: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: colors.danger,
    alignItems: 'center',
  },
  btnDangerDisabled: { backgroundColor: colors.border, opacity: 0.85 },
  btnDangerText: { fontSize: 15, fontWeight: '700', color: colors.white },
  btnDangerTextDisabled: { color: colors.mutedText },
});

const tenureStyles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.cardShadow,
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  sub: { fontSize: 12, color: colors.mutedText, lineHeight: 17, marginTop: 6, marginBottom: 12 },
  starScroll: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 4,
    paddingRight: 8,
  },
  starSlotWrap: { flexDirection: 'row', alignItems: 'center' },
  starConnector: {
    width: 14,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.primaryBorder,
    marginBottom: 36,
  },
  starSlot: {
    width: 88,
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  starMonthNum: { fontSize: 11, fontWeight: '800', color: colors.text, marginTop: 6 },
  starMonthLbl: { fontSize: 11, fontWeight: '600', color: colors.mutedText, marginTop: 2 },
  starHint: { fontSize: 9, fontWeight: '600', color: colors.primary, marginTop: 4, textAlign: 'center' },
  starHintMuted: { fontSize: 10, color: colors.mutedText, marginTop: 4 },
});
