import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { launchImageLibrary } from 'react-native-image-picker';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { setAuthTokens } from '../../store/agreementsSlice';
import {
  editPaymentWithRefresh,
  getAgreementDetailWithRefresh,
  revertPaymentWithRefresh,
  toggleLoanFlagWithRefresh,
  uploadCollateralImageWithRefresh,
  verifyPaymentWithRefresh,
  type AgreementDetailData,
} from '../../auth/api';
import { InAppProofViewer } from '../../components/InAppProofViewer';
import { useErrorToast } from '../../components/ErrorToastProvider';
import { buildAppRefreshControl } from '../../components/AppRefreshControl';
import { RefreshableScrollView } from '../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { formatInr, formatInrNoWholeRound } from '../../utils/currency';
import { StatusPill } from '../../components/StatusPill';
import type { AppColors } from '../../theme/colors';
import { useSharedStyles, useTheme } from '../../theme';
import type { AgreementFlowParamList } from '../../navigation/AgreementFlowParamList';
import type {
  Agreement,
  AgreementStatus,
  PaymentItem,
  PaymentRecordStatus,
  PaymentStatus,
  ScheduleInstallmentItem,
} from '../../types';

/** User must type this phrase (case-insensitive) to enable revert. */
const REVERT_CONFIRM_PHRASE = 'confirm revert';

function formatScheduleDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function mapDetailPaymentStatus(raw: string): PaymentStatus {
  const s = raw.toLowerCase();
  if (s === 'accepted' || s === 'paid' || s === 'completed') return 'Accepted';
  if (s === 'rejected' || s === 'failed') return 'Rejected';
  return 'Pending';
}

function parseYmdLocal(ymd: string): Date {
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3 || parts.some(n => Number.isNaN(n))) return new Date(ymd);
  const [y, m, d] = parts;
  const dt = new Date(y, m - 1, d);
  dt.setHours(0, 0, 0, 0);
  return dt;
}

function deriveAgreementStatusFromDetail(data: AgreementDetailData): AgreementStatus {
  if (data.is_closed) return 'Completed';
  if (data.amounts.remaining_amount <= 0) return 'Completed';
  const timeline = Array.isArray(data.timeline) ? data.timeline : [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const overdue = timeline.some(t => {
    if (String(t.status || '').toLowerCase() === 'overdue') return true;
    if (mapDetailPaymentStatus(t.status) !== 'Pending') return false;
    return parseYmdLocal(t.due_date) < today;
  });
  if (overdue) return 'Overdue';
  return 'Active';
}

function dedupeTimeline<T extends { id: string }>(rows: T[]): T[] {
  const seen = new Set<string>();
  return rows.filter(r => {
    const k = String(r.id || '').trim();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function formatScheduleTypeLabel(raw: string): string {
  const s = raw.trim().toLowerCase();
  if (!s) return '';
  if (s === 'interest') return 'Interest';
  if (s === 'principal') return 'Principal';
  if (s === 'mixed') return 'Principal + interest';
  return s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function formatPaymentRecordType(raw: string): string | undefined {
  const s = raw.trim().toLowerCase();
  if (!s) return undefined;
  if (s === 'upcoming') return 'Upcoming';
  if (s === 'partial') return 'Partial';
  if (s === 'adjustment') return 'Adjustment';
  return raw.trim();
}

function safeAmount(raw: unknown): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function normalizePaymentRecordStatus(raw: string): PaymentRecordStatus {
  const s = raw.trim().toLowerCase();
  if (s === 'pending' || s === 'paid' || s === 'partial' || s === 'overdue') return s;
  if (s === 'accepted' || s === 'completed') return 'paid';
  return 'pending';
}

function paymentNeedsLenderReview(p: PaymentItem, youAreLender: boolean): boolean {
  if (!youAreLender) return false;
  const r = p.recordStatus;
  if (r !== 'paid' && r !== 'partial') return false;
  const ver = (p.verificationStatus ?? 'pending').trim().toLowerCase();
  return ver === 'pending' || ver === '';
}

function paymentPillLabel(payment: PaymentItem): string {
  if (payment.status === 'Rejected') return 'Rejected';
  const r = payment.recordStatus ?? 'pending';
  const ver = (payment.verificationStatus ?? '').trim().toLowerCase();
  if ((r === 'paid' || r === 'partial') && (ver === 'pending' || ver === '')) {
    return r === 'partial' ? 'Partial · review' : 'Paid · review';
  }
  if (
    (r === 'paid' || r === 'partial') &&
    (ver === 'approved' || ver === 'verified' || ver === 'settle' || ver === 'settled')
  ) {
    return 'Verified';
  }
  if (r === 'paid') return 'Paid';
  if (r === 'partial') return 'Partial';
  if (r === 'overdue') return 'Overdue';
  return 'Pending';
}

function normalizePhoneForDisplay(phone: string | null | undefined): string {
  const raw = String(phone ?? '').trim();
  if (!raw) return '';
  if (raw.startsWith('+')) return raw;
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return `+${digits}`;
}

function normalizePhoneForDial(phone: string | null | undefined): string {
  const withPlus = normalizePhoneForDisplay(phone);
  return withPlus.replace(/\s+/g, '');
}

function agreementFromDetailApi(data: AgreementDetailData, currentUserId: string): Agreement {
  const paymentRows = Array.isArray(data.payments) ? data.payments : [];
  const borrowerIdFromPayments =
    paymentRows.map(p => String(p.borrower_id || '').trim()).find(Boolean) || '';
  const borrowerId = borrowerIdFromPayments || String(currentUserId || '').trim() || '';
  const timelineRows = Array.isArray(data.timeline) ? data.timeline : [];
  const timeline = dedupeTimeline(timelineRows).sort(
    (a, b) => parseYmdLocal(a.due_date).getTime() - parseYmdLocal(b.due_date).getTime(),
  );
  const scheduleInstallments: ScheduleInstallmentItem[] = timeline.map((t, idx) => {
    const raw = String(t.status || '').toLowerCase();
    let status = mapDetailPaymentStatus(t.status);
    const paidAmount = safeAmount(t.paid_amount);
    if (status === 'Pending' && paidAmount > 0 && paidAmount >= safeAmount(t.amount)) {
      status = 'Accepted';
    }
    const statusLabel = raw === 'overdue' ? 'Overdue' : undefined;
    const installmentNo =
      typeof t.installment_no === 'number' && !Number.isNaN(t.installment_no)
        ? t.installment_no
        : idx + 1;
    const installmentType = String(t.type || '').trim();
    return {
      id: t.id,
      dueDate: t.due_date,
      amount: Number(t.amount) || 0,
      installmentNo,
      installmentType,
      status,
      statusLabel,
    };
  });
  const payments: PaymentItem[] = paymentRows.map(p => {
    const recordStatus = normalizePaymentRecordStatus(String(p.status || ''));
    const verificationStatus =
      typeof p.verification_status === 'string' && p.verification_status.trim()
        ? p.verification_status.trim()
        : undefined;
    const verLower = (verificationStatus ?? 'pending').toLowerCase();
    let status: PaymentStatus = 'Pending';
    if (p.is_rejected) status = 'Rejected';
    else if (recordStatus === 'paid' || recordStatus === 'partial') {
      if (verLower === 'approved' || verLower === 'verified' || verLower === 'settle') {
        status = 'Accepted';
      } else status = 'Pending';
    } else if (recordStatus === 'overdue') status = 'Pending';
    else status = mapDetailPaymentStatus(p.status);

    const proofUrls = (() => {
      const u = p.proof_url;
      if (u == null) return undefined;
      if (typeof u === 'string') {
        const t = u.trim();
        return t ? [t] : undefined;
      }
      if (Array.isArray(u)) {
        const list = u.map(x => String(x).trim()).filter(Boolean);
        return list.length ? list : undefined;
      }
      return undefined;
    })();
    const proofUri = proofUrls?.[0];
    const note = p.remark?.trim() || undefined;
    const bid = String(p.borrower_id || '').trim();
    const submittedBy =
      status === 'Pending' && (proofUri || note) ? bid || borrowerId || '' : '';
    const method = formatPaymentRecordType(String(p.type || ''));
    return {
      id: p.id,
      dueDate: p.due_date,
      amount: safeAmount(p.amount),
      paidAmount: safeAmount(p.paid_amount),
      method,
      note,
      proofUri,
      proofUrls,
      status,
      submittedBy,
      verificationStatus,
      recordStatus,
    };
  });
  const tenureMonths =
    data.agreement.tenure > 0
      ? data.agreement.tenure
      : Math.min(60, Math.max(1, timeline.length));
  const penaltyRaw = data.agreement.penalty_rate;
  const penalty =
    penaltyRaw == null || Number.isNaN(Number(penaltyRaw)) ? 0 : Number(penaltyRaw);
  const collateralDesc = data.collateral.description?.trim();
  const collateralLine =
    collateralDesc ||
    (data.collateral.required ? 'Collateral required — description not provided' : '') ||
    undefined;
  return {
    id: data.loan_id,
    title: `${data.parties.borrower_name} – Agreement`,
    model: 'Periodic Interest + Flexible Principal',
    status: deriveAgreementStatusFromDetail(data),
    principal: Number(data.amounts.principal || 0),
    interestOrProfitPercent: 0,
    penaltyPercent: penalty,
    timelineMonths: tenureMonths,
    createdAt: data.agreement.start_date,
    lender: { id: `lender:${data.loan_id}`, name: data.parties.lender_name, phone: data.parties.lender_phone ?? '' },
    borrower: {
      id: borrowerId,
      name: data.parties.borrower_name,
      phone: data.parties.borrower_phone,
    },
    collateral: collateralLine,
    collateralImageUrl: undefined,
    acceptedByBoth: true,
    payments,
    scheduleInstallments,
    isFlagged: Boolean(data.is_flagged),
  };
}

function TenureStarTimeline({
  agreement,
  schedule,
}: {
  agreement: Agreement;
  schedule: ScheduleInstallmentItem[];
}) {
  const { colors } = useTheme();
  const tenureStyles = useMemo(() => makeTenureStyles(colors), [colors]);
  const slots = useMemo(() => {
    const tenure = Math.max(
      1,
      Math.min(Math.max(agreement.timelineMonths || 0, schedule.length || 0), 60),
    );
    return Array.from({ length: tenure }, (_, i) => {
      const payment = schedule[i];
      if (!payment) {
        return {
          i,
          starName: 'star-outline' as const,
          starColor: colors.border,
          monthShort: '—',
          hint: 'No row',
          hintMuted: true,
        };
      }
      const due = parseYmdLocal(payment.dueDate);
      const monthShort = Number.isNaN(due.getTime())
        ? formatScheduleDate(payment.dueDate)
        : due.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const hasAccepted = payment.status === 'Accepted';
      const isOverdue = payment.statusLabel === 'Overdue';
      const hasPending = payment.status === 'Pending';
      const hasRejected = payment.status === 'Rejected';
      let starName: 'star' | 'star-half' | 'star-outline' = 'star-outline';
      let starColor = colors.border;
      if (hasAccepted) {
        starName = 'star';
        starColor = colors.primary;
      } else if (hasPending || isOverdue) {
        starName = 'star-half';
        starColor = isOverdue ? colors.danger : colors.warningText;
      } else if (hasRejected) {
        starColor = colors.danger;
      }
      const hint = hasAccepted
        ? 'Received'
        : isOverdue
          ? 'Overdue'
          : hasPending
            ? 'Awaiting receipt'
            : hasRejected
              ? 'Review needed'
              : '';
      return { i, starName, starColor, monthShort, hint, hintMuted: false };
    });
  }, [agreement.timelineMonths, schedule, colors]);

  if (slots.length === 0) {
    return null;
  }

  const n = slots.length;

  return (
    <View style={tenureStyles.card}>
      <Text style={tenureStyles.title}>Tenure timeline</Text>
      <Text style={tenureStyles.sub}>
        {n} instalments from {formatScheduleDate(agreement.createdAt)}. Each star matches schedule order; filled =
        received; half = pending.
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
              <Text style={tenureStyles.starMonthNum}>Inst. {slot.i + 1}</Text>
              <Text style={tenureStyles.starMonthLbl}>{slot.monthShort}</Text>
              {slot.hintMuted ? (
                <Text style={tenureStyles.starHintMuted}>{slot.hint}</Text>
              ) : slot.hint ? (
                <Text style={tenureStyles.starHint} numberOfLines={2}>
                  {slot.hint}
                </Text>
              ) : (
                <Text style={tenureStyles.starHintMuted}>Scheduled</Text>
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
  const { colors } = useTheme();
  const stepperStyles = useMemo(() => makeStepperStyles(colors), [colors]);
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

function TimelineScheduleRow({
  row,
  index,
  total,
  formatAmount,
}: {
  row: ScheduleInstallmentItem;
  index: number;
  total: number;
  formatAmount: (n: number) => string;
}) {
  const { colors } = useTheme();
  const payRowStyles = useMemo(() => makePayRowStyles(colors), [colors]);
  const isLast = index === total - 1;
  const done = row.status === 'Accepted';
  const rejected = row.status === 'Rejected';
  const lineColor = done ? colors.primary : colors.border;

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
            <Text style={payRowStyles.payTitle}>
              {row.installmentNo != null ? `Instalment ${row.installmentNo}` : `Instalment ${index + 1}`}
            </Text>
            <Text style={payRowStyles.payDate}>{formatScheduleDate(row.dueDate)}</Text>
            {row.installmentType ? (
              <Text style={payRowStyles.payType}>{formatScheduleTypeLabel(row.installmentType)}</Text>
            ) : null}
          </View>
          <Text style={payRowStyles.payAmount}>{formatAmount(row.amount)}</Text>
        </View>
        <View style={payRowStyles.pillRow}>
          <StatusPill
            status={row.statusLabel ?? (row.status === 'Accepted' ? 'Received' : row.status)}
          />
        </View>
      </View>
    </View>
  );
}

type EditProofSlot = {
  id: string;
  localUri: string | null;
  publicUrl: string | null;
  uploading: boolean;
};

function proofUrlsFromPayment(payment: PaymentItem): string[] {
  if (payment.proofUrls?.length) return payment.proofUrls.filter(Boolean);
  const one = payment.proofUri?.trim();
  return one ? [one] : [];
}

function seedEditProofSlots(payment: PaymentItem): EditProofSlot[] {
  return proofUrlsFromPayment(payment).map((url, i) => ({
    id: `seed-${i}-${url.slice(-20)}`,
    localUri: null,
    publicUrl: url,
    uploading: false,
  }));
}

function PaymentScheduleRow({
  payment,
  index,
  total,
  youAreLender,
  accessToken,
  refreshToken,
  onPaymentUpdated,
  formatAmount,
  onViewProofs,
  loanClosed,
}: {
  payment: PaymentItem;
  index: number;
  total: number;
  youAreLender: boolean;
  accessToken: string | undefined;
  refreshToken: string | undefined;
  onPaymentUpdated: () => void;
  formatAmount: (n: number) => string;
  onViewProofs: (urls: string[], startIndex?: number, title?: string) => void;
  loanClosed: boolean;
}) {
  const { colors } = useTheme();
  const payRowStyles = useMemo(() => makePayRowStyles(colors), [colors]);
  const editModalStyles = useMemo(() => makeEditModalStyles(colors), [colors]);
  const revertModalStyles = useMemo(() => makeRevertModalStyles(colors), [colors]);
  const dispatch = useAppDispatch();
  const { showErrorToast, showSuccessToast } = useErrorToast();
  const [verifying, setVerifying] = useState(false);
  const [revertBusy, setRevertBusy] = useState(false);
  const [revertModalOpen, setRevertModalOpen] = useState(false);
  const [revertConfirmInput, setRevertConfirmInput] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [editRemark, setEditRemark] = useState('');
  const [editSlots, setEditSlots] = useState<EditProofSlot[]>([]);
  const [editSaving, setEditSaving] = useState(false);
  const editSlotIdRef = useRef(0);

  const isLast = index === total - 1;
  const done = payment.status === 'Accepted';
  const rejected = payment.status === 'Rejected';
  const record = payment.recordStatus ?? 'pending';
  const lineColor = done ? colors.primary : record === 'overdue' ? colors.danger : colors.border;
  const proofList = proofUrlsFromPayment(payment);
  const hasProof = proofList.length > 0;
  const primaryProofUrl = proofList[0];
  const verificationRaw = (payment.verificationStatus ?? '').trim().toLowerCase();
  const needsVerify =
    !loanClosed &&
    youAreLender &&
    payment.status === 'Pending' &&
    (verificationRaw === '' || verificationRaw === 'pending');
  const canRevertVerified =
    !loanClosed &&
    youAreLender &&
    (verificationRaw === 'verified' ||
      verificationRaw === 'approved' ||
      verificationRaw === 'settle' ||
      verificationRaw === 'settled');
  const revertPhraseMatches = revertConfirmInput.trim().toLowerCase() === REVERT_CONFIRM_PHRASE.toLowerCase();
  const dueAmount = safeAmount(payment.amount);
  const paidAmount = safeAmount(payment.paidAmount);
  const pendingAmount = Math.max(0, dueAmount - paidAmount);
  const paidAmountLabel = paidAmount > 0 ? formatAmount(paidAmount) : 'Not paid';
  const isPartialPayment = paidAmount > 0 && pendingAmount > 0;

  const openEditModal = () => {
    setEditRemark(payment.note ?? '');
    setEditSlots(seedEditProofSlots(payment));
    setEditOpen(true);
  };

  const closeEditModal = () => {
    if (editSaving) return;
    setEditOpen(false);
  };

  const pickEditProofImage = () => {
    if (!accessToken || !refreshToken) {
      showErrorToast('Please sign in again to upload');
      return;
    }
    launchImageLibrary({ mediaType: 'photo', selectionLimit: 1 }, response => {
      if (response.didCancel || response.errorMessage) {
        if (response.errorMessage) showErrorToast(response.errorMessage);
        return;
      }
      const asset = response.assets?.[0];
      if (!asset?.uri) return;
      editSlotIdRef.current += 1;
      const slotId = `new-${editSlotIdRef.current}`;
      setEditSlots(prev => [
        ...prev,
        { id: slotId, localUri: asset.uri!, publicUrl: null, uploading: true },
      ]);
      void (async () => {
        try {
          const result = await uploadCollateralImageWithRefresh(
            { accessToken, refreshToken },
            asset.uri!,
            asset.type || 'image/jpeg',
            asset.fileName ?? null,
            'payment-proofs',
          );
          dispatch(
            setAuthTokens({
              accessToken: result.session.accessToken,
              refreshToken: result.session.refreshToken,
            }),
          );
          setEditSlots(prev =>
            prev.map(s =>
              s.id === slotId ? { ...s, publicUrl: result.publicUrl, uploading: false } : s,
            ),
          );
          showSuccessToast('Image uploaded');
        } catch (e) {
          setEditSlots(prev => prev.filter(s => s.id !== slotId));
          showErrorToast(e instanceof Error ? e.message : 'Upload failed');
        }
      })();
    });
  };

  const removeEditSlot = (slotId: string) => {
    setEditSlots(prev => prev.filter(s => s.id !== slotId));
  };

  const submitEditPayment = () => {
    if (!accessToken || !refreshToken) {
      showErrorToast('Please sign in again');
      return;
    }
    if (editSlots.some(s => s.uploading)) {
      showErrorToast('Wait for uploads to finish');
      return;
    }
    const proof_urls = editSlots.map(s => s.publicUrl?.trim()).filter((u): u is string => !!u);
    setEditSaving(true);
    void (async () => {
      try {
        const nextSession = await editPaymentWithRefresh(
          { accessToken, refreshToken },
          { payment_id: payment.id, proof_urls, remark: editRemark.trim() },
        );
        dispatch(
          setAuthTokens({
            accessToken: nextSession.accessToken,
            refreshToken: nextSession.refreshToken,
          }),
        );
        showSuccessToast('Payment updated');
        setEditOpen(false);
        onPaymentUpdated();
      } catch (e) {
        showErrorToast(e instanceof Error ? e.message : 'Could not save changes');
      } finally {
        setEditSaving(false);
      }
    })();
  };

  const onVerifySubmit = () => {
    if (!accessToken || !refreshToken) {
      showErrorToast('Please sign in again');
      return;
    }
    setVerifying(true);
    void (async () => {
      try {
        const nextSession = await verifyPaymentWithRefresh(
          { accessToken, refreshToken },
          { payment_id: payment.id, action: 'settle' },
        );
        dispatch(
          setAuthTokens({
            accessToken: nextSession.accessToken,
            refreshToken: nextSession.refreshToken,
          }),
        );
        showSuccessToast('Payment marked as received');
        onPaymentUpdated();
      } catch (e) {
        showErrorToast(e instanceof Error ? e.message : 'Verification failed');
      } finally {
        setVerifying(false);
      }
    })();
  };

  const openRevertModal = () => {
    setRevertConfirmInput('');
    setRevertModalOpen(true);
  };

  const closeRevertModal = () => {
    if (revertBusy) return;
    setRevertModalOpen(false);
    setRevertConfirmInput('');
  };

  const submitRevertPayment = () => {
    if (!accessToken || !refreshToken) {
      showErrorToast('Please sign in again');
      return;
    }
    if (!revertPhraseMatches) return;
    setRevertBusy(true);
    void (async () => {
      try {
        const nextSession = await revertPaymentWithRefresh(
          { accessToken, refreshToken },
          { payment_id: payment.id },
        );
        dispatch(
          setAuthTokens({
            accessToken: nextSession.accessToken,
            refreshToken: nextSession.refreshToken,
          }),
        );
        showSuccessToast('Payment reverted');
        closeRevertModal();
        onPaymentUpdated();
      } catch (e) {
        showErrorToast(e instanceof Error ? e.message : 'Could not revert payment');
      } finally {
        setRevertBusy(false);
      }
    })();
  };

  const editUploading = editSlots.some(s => s.uploading);
  const canSaveEdit = !editSaving && !editUploading;

  return (
    <>
    <View style={[payRowStyles.row, editOpen && payRowStyles.rowInlineEdit]}>
      {!editOpen ? (
        <>
      <View style={payRowStyles.rail}>
        <View
          style={[
            payRowStyles.node,
            done && payRowStyles.nodeDone,
            rejected && payRowStyles.nodeRejected,
            !done && !rejected && record === 'overdue' && payRowStyles.nodeOverdue,
            !done && !rejected && record !== 'overdue' && payRowStyles.nodePending,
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
          <View style={payRowStyles.titleRowRight}>
            {!youAreLender && !loanClosed ? (
              <Pressable
                onPress={openEditModal}
                style={({ pressed }) => [payRowStyles.editIconBtn, pressed && payRowStyles.btnPressed]}
                accessibilityRole="button"
                accessibilityLabel="Edit payment proofs and remark"
              >
                <Ionicons name="create-outline" size={22} color={colors.primary} />
              </Pressable>
            ) : null}
            <Text style={payRowStyles.payAmount}>{formatAmount(dueAmount)}</Text>
          </View>
        </View>

        <View style={payRowStyles.detailBlock}>
          <View style={payRowStyles.amountSummaryGrid}>
            <View style={payRowStyles.amountSummaryItem}>
              <Text style={payRowStyles.amountSummaryLabel}>Due</Text>
              <Text style={payRowStyles.amountSummaryValue}>{formatAmount(dueAmount)}</Text>
            </View>
            <View style={payRowStyles.amountSummaryItem}>
              <Text style={payRowStyles.amountSummaryLabel}>Paid</Text>
              <Text style={payRowStyles.amountSummaryValue}>{paidAmountLabel}</Text>
            </View>
            <View style={payRowStyles.amountSummaryItem}>
              <Text style={payRowStyles.amountSummaryLabel}>Pending</Text>
              <Text style={payRowStyles.amountSummaryValue}>
                {pendingAmount > 0 ? formatAmount(pendingAmount) : formatAmount(0)}
              </Text>
            </View>
          </View>
          <View style={payRowStyles.metaRow}>
            <Text style={payRowStyles.detailKey}>Method</Text>
            <Text style={payRowStyles.detailVal}>{payment.method?.trim() || '—'}</Text>
          </View>
          {isPartialPayment ? (
            <View style={payRowStyles.partialBadge}>
              <Ionicons name="information-circle-outline" size={14} color={colors.warningText} />
              <Text style={payRowStyles.partialBadgeText}>Partial payment received</Text>
            </View>
          ) : null}
          {payment.verificationStatus?.trim() ? (
            <View style={payRowStyles.metaRow}>
              <Text style={payRowStyles.detailKey}>Verification</Text>
              <Text style={payRowStyles.detailVal}>{payment.verificationStatus.trim()}</Text>
            </View>
          ) : null}
          {!hasProof ? <Text style={payRowStyles.detailMuted}>No proof attached</Text> : null}
          {payment.note?.trim() ? (
            <View style={payRowStyles.remarkBox}>
              <Text style={payRowStyles.remarkLabel}>Remark</Text>
              <Text style={payRowStyles.remarkText}>{payment.note.trim()}</Text>
            </View>
          ) : null}
        </View>

        <View style={payRowStyles.actionRow}>
          {loanClosed ? <Text style={payRowStyles.closedLoanHint}>Loan closed. View only.</Text> : null}
          {hasProof && primaryProofUrl ? (
            <Pressable
              onPress={() => onViewProofs(proofList, 0, 'Payment proof')}
              style={({ pressed }) => [payRowStyles.btnProof, pressed && payRowStyles.btnPressed]}
            >
              <Ionicons name="document-text-outline" size={18} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={payRowStyles.btnProofText}>
                  {proofList.length > 1 ? 'View proofs' : 'View proof'}
                </Text>
                {proofList.length > 1 ? (
                  <Text style={payRowStyles.btnProofSub}>{proofList.length} attachments · in app</Text>
                ) : (
                  <Text style={payRowStyles.btnProofSub}>Open in viewer</Text>
                )}
              </View>
            </Pressable>
          ) : null}
          {needsVerify ? (
            <View style={payRowStyles.verifyBlock}>
              <Text style={payRowStyles.verifyTitle}>Mark as received</Text>
              <Text style={payRowStyles.verifyHint}>
                Confirm you have checked the proof and amount; this marks the payment as settled.
              </Text>
              <Pressable
                onPress={onVerifySubmit}
                disabled={verifying}
                style={({ pressed }) => [
                  payRowStyles.btnVerifySubmit,
                  (pressed || verifying) && payRowStyles.btnPressed,
                ]}
              >
                {verifying ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={payRowStyles.btnVerifySubmitText}>Mark as received</Text>
                )}
              </Pressable>
            </View>
          ) : null}
          {canRevertVerified ? (
            <Pressable
              onPress={openRevertModal}
              style={({ pressed }) => [payRowStyles.revertIconBtn, pressed && payRowStyles.btnPressed]}
              accessibilityRole="button"
              accessibilityLabel="Revert verified payment"
            >
              <Ionicons name="arrow-undo-outline" size={16} color={colors.danger} />
              <Text style={payRowStyles.revertIconText}>Revert</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={payRowStyles.pillRow}>
          <StatusPill status={paymentPillLabel(payment)} />
        </View>
      </View>
        </>
      ) : (
        <View style={payRowStyles.inlineEditShell}>
          <KeyboardAvoidingView
            style={payRowStyles.inlineEditKb}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={editModalStyles.cardHeader}>
              <Pressable
                onPress={closeEditModal}
                style={({ pressed }) => [payRowStyles.inlineBackBtn, pressed && payRowStyles.btnPressed]}
                accessibilityRole="button"
                accessibilityLabel="Back"
              >
                <Ionicons name="chevron-back" size={26} color={colors.primary} />
              </Pressable>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={editModalStyles.title}>Edit payment</Text>
                <Text style={editModalStyles.subtitle}>
                  Payment {index + 1} · {formatScheduleDate(payment.dueDate)}
                </Text>
              </View>
              <Pressable
                onPress={closeEditModal}
                style={({ pressed }) => [editModalStyles.closeBtn, pressed && payRowStyles.btnPressed]}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Ionicons name="close" size={24} color={colors.mutedText} />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              style={payRowStyles.inlineEditScroll}
              contentContainerStyle={editModalStyles.scrollContent}
            >
              <Text style={editModalStyles.fieldLabel}>Receipt images</Text>
              <Text style={editModalStyles.fieldHint}>
                Thumbnails below · tap × to remove · add as many as you need.
              </Text>
              {editSlots.length > 0 ? (
                <View style={editModalStyles.thumbGrid}>
                  {editSlots.map(slot => {
                    const previewUri = slot.publicUrl ?? slot.localUri;
                    return (
                      <View key={slot.id} style={editModalStyles.thumbWrap}>
                        <Pressable
                          onPress={() => {
                            if (previewUri && !slot.uploading) {
                              onViewProofs([previewUri], 0, 'Receipt preview');
                            }
                          }}
                          disabled={!previewUri || slot.uploading}
                          style={editModalStyles.thumbHit}
                          accessibilityRole="button"
                          accessibilityLabel="View full size"
                        >
                          <Image
                            source={{ uri: previewUri ?? '' }}
                            style={editModalStyles.thumbImage}
                            resizeMode="cover"
                          />
                        </Pressable>
                        {slot.uploading ? (
                          <View style={editModalStyles.thumbLoading}>
                            <ActivityIndicator color={colors.white} size="small" />
                          </View>
                        ) : null}
                        <Pressable
                          style={({ pressed }) => [
                            editModalStyles.thumbRemove,
                            pressed && payRowStyles.btnPressed,
                          ]}
                          onPress={() => removeEditSlot(slot.id)}
                          disabled={slot.uploading}
                          accessibilityRole="button"
                          accessibilityLabel="Remove image"
                        >
                          <Ionicons name="close-circle" size={22} color={colors.white} />
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <Text style={editModalStyles.emptyThumbs}>No images yet — add from gallery.</Text>
              )}

              <Pressable
                style={({ pressed }) => [editModalStyles.addImageBtn, pressed && payRowStyles.btnPressed]}
                onPress={pickEditProofImage}
              >
                <Ionicons name="images-outline" size={20} color={colors.primary} />
                <Text style={editModalStyles.addImageBtnText}>Add image from gallery</Text>
              </Pressable>

              <Text style={[editModalStyles.fieldLabel, editModalStyles.remarkLabelSpacing]}>Remark</Text>
              <TextInput
                style={editModalStyles.remarkInput}
                value={editRemark}
                onChangeText={setEditRemark}
                placeholder="Note to your lender (UPI ref, context…)"
                placeholderTextColor={colors.mutedText}
                multiline
                textAlignVertical="top"
              />

              <View style={editModalStyles.modalActions}>
                <Pressable
                  onPress={closeEditModal}
                  style={({ pressed }) => [editModalStyles.btnSecondary, pressed && payRowStyles.btnPressed]}
                >
                  <Text style={editModalStyles.btnSecondaryText}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={submitEditPayment}
                  disabled={!canSaveEdit}
                  style={({ pressed }) => [
                    editModalStyles.btnPrimary,
                    !canSaveEdit && editModalStyles.btnPrimaryDisabled,
                    canSaveEdit && pressed && payRowStyles.btnPressed,
                  ]}
                >
                  {editSaving ? (
                    <ActivityIndicator color={colors.white} />
                  ) : (
                    <Text style={editModalStyles.btnPrimaryText}>Save changes</Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      )}
    </View>
    <Modal
      visible={revertModalOpen}
      transparent
      animationType="fade"
      onRequestClose={closeRevertModal}
    >
      <View style={revertModalStyles.root}>
        <Pressable style={StyleSheet.absoluteFill} onPress={closeRevertModal} accessibilityLabel="Close revert dialog" />
        <View style={revertModalStyles.card}>
          <View style={revertModalStyles.cardHeader}>
            <View style={revertModalStyles.iconWrap}>
              <Ionicons name="warning-outline" size={22} color={colors.danger} />
            </View>
            <Text style={revertModalStyles.title}>Revert this payment?</Text>
          </View>
          <Text style={revertModalStyles.body}>
            This will revert verification for this payment. Type{' '}
            <Text style={revertModalStyles.bodyStrong}>{REVERT_CONFIRM_PHRASE}</Text> to continue.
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
              disabled={revertBusy}
              style={({ pressed }) => [revertModalStyles.btnSecondary, pressed && payRowStyles.btnPressed]}
            >
              <Text style={revertModalStyles.btnSecondaryText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={submitRevertPayment}
              disabled={!revertPhraseMatches || revertBusy}
              style={({ pressed }) => [
                revertModalStyles.btnDanger,
                (!revertPhraseMatches || revertBusy) && revertModalStyles.btnDangerDisabled,
                pressed && revertPhraseMatches && !revertBusy && payRowStyles.btnPressed,
              ]}
            >
              {revertBusy ? (
                <ActivityIndicator color={colors.white} />
              ) : (
                <Text
                  style={[
                    revertModalStyles.btnDangerText,
                    (!revertPhraseMatches || revertBusy) && revertModalStyles.btnDangerTextDisabled,
                  ]}
                >
                  Revert payment
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
    </>
  );
}

export function AgreementDetailScreen() {
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const detailStyles = useMemo(() => makeDetailStyles(colors), [colors]);
  const payRowStyles = useMemo(() => makePayRowStyles(colors), [colors]);
  const revertModalStyles = useMemo(() => makeRevertModalStyles(colors), [colors]);
  const layoutStyles = useMemo(() => makeAgreementDetailLayoutStyles(colors), [colors]);
  const route = useRoute<RouteProp<AgreementFlowParamList, 'AgreementDetail'>>();
  const navigation = useNavigation<NativeStackNavigationProp<AgreementFlowParamList>>();
  const { agreementId } = route.params;
  const dispatch = useAppDispatch();
  const { showErrorToast } = useErrorToast();
  const { agreements, currentUserId, auth } = useAppSelector(s => s);
  const [detailPayload, setDetailPayload] = useState<AgreementDetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState(true);
  const [proofViewer, setProofViewer] = useState<{
    urls: string[];
    index: number;
    title: string;
  } | null>(null);
  const [loanFlagConfirmOpen, setLoanFlagConfirmOpen] = useState(false);
  const [loanFlagBusy, setLoanFlagBusy] = useState(false);

  const openProofs = useCallback((urls: string[], startIndex = 0, title = 'Document') => {
    const list = urls.map(u => String(u).trim()).filter(Boolean);
    if (!list.length) return;
    const ix = Math.min(Math.max(0, startIndex), list.length - 1);
    setProofViewer({ urls: list, index: ix, title });
  }, []);

  const loadAgreementDetail = useCallback(
    async (opts?: { showFullScreenLoading?: boolean }) => {
      if (!auth.accessToken || !auth.refreshToken) {
        setDetailPayload(null);
        if (opts?.showFullScreenLoading) setDetailLoading(false);
        return;
      }
      if (opts?.showFullScreenLoading) setDetailLoading(true);
      try {
        const result = await getAgreementDetailWithRefresh(
          { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
          agreementId,
        );
        dispatch(
          setAuthTokens({
            accessToken: result.session.accessToken,
            refreshToken: result.session.refreshToken,
          }),
        );
        setDetailPayload(result.data);
      } catch (e) {
        setDetailPayload(null);
        showErrorToast(e instanceof Error ? e.message : 'Unable to load agreement');
      } finally {
        if (opts?.showFullScreenLoading) setDetailLoading(false);
      }
    },
    [agreementId, auth.accessToken, auth.refreshToken, dispatch, showErrorToast],
  );

  useEffect(() => {
    void loadAgreementDetail({ showFullScreenLoading: true });
  }, [loadAgreementDetail]);

  const agreement = useMemo(() => {
    if (detailPayload) return agreementFromDetailApi(detailPayload, currentUserId);
    console.log({agreements});
    return agreements.find(a => a.id === agreementId);
  }, [agreements, agreementId, currentUserId, detailPayload]);

  const sortedPayments = useMemo(() => {
    if (!agreement) return [];
    return [...agreement.payments].sort(
      (a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime(),
    );
  }, [agreement]);

  /** API `timeline` only — never use `payments` here (payment schedule is a separate section). */
  const sortedSchedule = useMemo((): ScheduleInstallmentItem[] => {
    if (!agreement?.scheduleInstallments?.length) return [];
    return [...agreement.scheduleInstallments].sort(
      (a, b) => parseYmdLocal(a.dueDate).getTime() - parseYmdLocal(b.dueDate).getTime(),
    );
  }, [agreement]);

  const reloadDetail = useCallback(async () => {
    await loadAgreementDetail({ showFullScreenLoading: false });
  }, [loadAgreementDetail]);

  const { refreshing, onRefresh } = usePullToRefresh(reloadDetail);

  if (detailLoading) {
    return (
      <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
        <View style={[sharedStyles.screenCenter, { flex: 1 }]}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[sharedStyles.metaText, { marginTop: 12 }]}>Loading agreement…</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!agreement) {
    return (
      <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
        <View style={[sharedStyles.screenCenter, { flex: 1 }]}>
          <Text style={sharedStyles.metaText}>Agreement not found.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const youAreLender = detailPayload
    ? Boolean(agreement.borrower.id)
      ? agreement.borrower.id !== currentUserId
      : true
    : agreement.lender.id === currentUserId;
  const formatMoney = youAreLender ? formatInr : formatInrNoWholeRound;
  const counterpartyContact = youAreLender ? agreement.borrower : agreement.lender;
  const counterpartyFirstName = counterpartyContact.name.split(/\s+/)[0] || counterpartyContact.name;
  const counterpartyPhoneDisplay = normalizePhoneForDisplay(counterpartyContact.phone);
  const counterpartyPhoneDial = normalizePhoneForDial(counterpartyContact.phone);
  const paidTotal = agreement.payments.filter(p => p.status === 'Accepted').reduce((s, p) => s + p.amount, 0);
  const principalDisplay = detailPayload?.amounts.principal ?? agreement.principal;
  const paidDisplay = detailPayload?.amounts.total_paid ?? paidTotal;
  const remainingDisplay =
    detailPayload?.amounts.remaining_amount ?? Math.max(0, agreement.principal - paidTotal);
  const nextScheduleDue = sortedSchedule.find(
    s => s.status === 'Pending' || s.statusLabel === 'Overdue',
  );
  const nextPaymentPending =
    sortedPayments.find(p => paymentNeedsLenderReview(p, youAreLender)) ??
    sortedPayments.find(p => (p.recordStatus ?? 'pending') === 'pending' && p.status === 'Pending');
  const pendingInstallments = sortedSchedule.filter(
    s => s.status !== 'Accepted' || s.statusLabel === 'Overdue',
  ).length;

  const borrowerShort = agreement.borrower.name.split(/\s+/)[0] ?? 'Borrower';
  const lenderDone = agreement.acceptedByBoth;
  const timelineDone = sortedSchedule.length > 0;
  const borrowerDone = detailPayload
    ? (detailPayload.amounts.remaining_amount ?? 1) <= 0
    : agreement.payments.length > 0 &&
        agreement.payments.every(p => p.status === 'Accepted') &&
        agreement.status !== 'Disputed';

  const dial = () => {
    if (!counterpartyPhoneDial) return;
    void Linking.openURL(`tel:${counterpartyPhoneDial}`);
  };

  const collateralImageUrls = Array.isArray(detailPayload?.collateral.images)
    ? detailPayload!.collateral.images.map(x => String(x).trim()).filter(Boolean)
    : agreement.collateralImageUrl
      ? [agreement.collateralImageUrl]
      : [];
  const collateralDescription = detailPayload?.collateral.description?.trim() || agreement.collateral?.trim() || '';
  const hasCollateral = Boolean(collateralDescription) || collateralImageUrls.length > 0;
  const collateralPrimary =
    collateralDescription ||
    (collateralImageUrls.length > 0 ? 'Document attached' : '') ||
    'None specified';

  const loanFlagged = Boolean(detailPayload?.is_flagged ?? agreement.isFlagged);
  const isLoanClosed = Boolean(detailPayload?.is_closed);

  const submitLoanFlagToggle = async () => {
    if (!auth.accessToken || !auth.refreshToken || loanFlagBusy) return;
    setLoanFlagBusy(true);
    try {
      const result = await toggleLoanFlagWithRefresh(
        { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
        agreement.id,
        loanFlagged,
      );
      dispatch(
        setAuthTokens({
          accessToken: result.session.accessToken,
          refreshToken: result.session.refreshToken,
        }),
      );
      setDetailPayload(prev =>
        prev ? { ...prev, is_flagged: result.isFlagged } : prev,
      );
      setLoanFlagConfirmOpen(false);
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Could not update flag');
    } finally {
      setLoanFlagBusy(false);
    }
  };

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <RefreshableScrollView
        style={sharedStyles.screen}
        contentContainerStyle={sharedStyles.listContent}
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
      >
        <View style={sharedStyles.cardElevated}>
          <Text style={sharedStyles.sectionTitle}>Parties</Text>
          <Text style={sharedStyles.metaText}>
            {agreement.lender.name} (Lender) and {agreement.borrower.name} (Borrower).
          </Text>
          <Text style={sharedStyles.metaText}>You are the {youAreLender ? 'lender' : 'borrower'}.</Text>
          {youAreLender && !isLoanClosed ? (
            <View
              style={{
                marginTop: 14,
                padding: 12,
                borderRadius: 12,
                backgroundColor: loanFlagged ? colors.warningSoft : colors.primarySoft,
                borderWidth: 1,
                borderColor: loanFlagged ? colors.warningText : colors.primaryBorder,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons
                  name={loanFlagged ? 'flag' : 'flag-outline'}
                  size={20}
                  color={loanFlagged ? colors.warningText : colors.primary}
                />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '800', color: colors.text }}>
                    {loanFlagged ? 'Loan is flagged' : 'Loan is not flagged'}
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.mutedText, marginTop: 2 }}>
                    Flagged loans stand out in your list for follow-up.
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => setLoanFlagConfirmOpen(true)}
                style={({ pressed }) => [
                  {
                    marginTop: 10,
                    paddingVertical: 10,
                    borderRadius: 10,
                    backgroundColor: colors.white,
                    alignItems: 'center',
                    borderWidth: 1,
                    borderColor: colors.border,
                  },
                  pressed && { opacity: 0.9 },
                ]}
              >
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.primary }}>
                  {loanFlagged ? 'Remove flag' : 'Flag this loan'}
                </Text>
              </Pressable>
            </View>
          ) : null}
          {isLoanClosed ? (
            <View style={layoutStyles.closedPillRow}>
              <StatusPill status="Completed" />
              <Text style={layoutStyles.closedPillHint}>Loan is closed. Edit actions are disabled.</Text>
            </View>
          ) : null}
          <Text style={sharedStyles.metaStrong}>Model: {agreement.model}</Text>
          <Pressable style={detailStyles.callRow} onPress={dial}>
            <Ionicons name="call-outline" size={20} color={colors.primary} />
            <Text style={detailStyles.callText}>Call {counterpartyFirstName}</Text>
            <Text style={sharedStyles.metaText}>{counterpartyPhoneDisplay || 'No phone'}</Text>
          </Pressable>
        </View>

        <View style={sharedStyles.cardElevated}>
          <Text style={sharedStyles.sectionTitle}>Amounts</Text>
          <Text style={sharedStyles.metaText}>Principal {formatMoney(principalDisplay)}</Text>
          <Text style={sharedStyles.metaText}>Total paid (accepted) {formatMoney(paidDisplay)}</Text>
          <Text style={sharedStyles.metaStrong}>Outstanding {formatMoney(remainingDisplay)}</Text>
        </View>

        <View style={sharedStyles.cardElevated}>
          <Text style={sharedStyles.metaText} numberOfLines={2}>
            Agreement from {formatScheduleDate(agreement.createdAt)} · {agreement.timelineMonths} months · Penalty{' '}
            {agreement.penaltyPercent > 0 ? `${agreement.penaltyPercent}%` : '—'}
          </Text>
          <HorizontalAgreementStepper
            lenderDone={lenderDone}
            timelineDone={timelineDone}
            borrowerDone={borrowerDone}
            borrowerLabel={borrowerShort}
          />
        </View>

        <TenureStarTimeline agreement={agreement} schedule={sortedSchedule} />

        <View style={layoutStyles.scheduleCard}>
          <View style={layoutStyles.scheduleHeader}>
            <Text style={layoutStyles.scheduleTitle}>Instalment schedule</Text>
            <StatusPill status={agreement.status} />
          </View>
          <Text style={sharedStyles.metaText}>
            Planned instalments from the loan agreement (due dates and amounts).
          </Text>
          {nextScheduleDue ? (
            <Text style={layoutStyles.nextDueHint}>
              Next due {formatMoney(nextScheduleDue.amount)} on {formatScheduleDate(nextScheduleDue.dueDate)}
            </Text>
          ) : null}
          {sortedSchedule.length === 0 ? (
            <Text style={[sharedStyles.metaText, { marginTop: 8 }]}>No instalments on this agreement.</Text>
          ) : (
            <View style={layoutStyles.scheduleScrollShell}>
              <ScrollView
                nestedScrollEnabled
                showsVerticalScrollIndicator
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={layoutStyles.scheduleScrollContent}
              >
                {sortedSchedule.map((row, i) => (
                  <TimelineScheduleRow
                    key={row.id}
                    row={row}
                    index={i}
                    total={sortedSchedule.length}
                    formatAmount={formatMoney}
                  />
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        <View style={layoutStyles.scheduleCard}>
          <View style={layoutStyles.scheduleHeader}>
            <Text style={layoutStyles.scheduleTitle}>Payment schedule</Text>
            <StatusPill status={agreement.status} />
          </View>
          <Text style={sharedStyles.metaText}>
            Payments reported by the borrower (amount, due date, proof). Not the same as the planned instalment list
            above.
          </Text>
          {nextPaymentPending ? (
            <Text style={layoutStyles.nextDueHint}>
              Next to review {formatMoney(nextPaymentPending.amount)} · due{' '}
              {formatScheduleDate(nextPaymentPending.dueDate)}
            </Text>
          ) : null}
          {sortedPayments.length === 0 ? (
            <Text style={[sharedStyles.metaText, { marginTop: 8 }]}>No payment submissions yet.</Text>
          ) : (
            <View style={layoutStyles.scheduleScrollShell}>
              <ScrollView
                nestedScrollEnabled
                showsVerticalScrollIndicator
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={layoutStyles.scheduleScrollContent}
              >
                {sortedPayments.map((p, i) => (
                  <PaymentScheduleRow
                    key={p.id}
                    payment={p}
                    index={i}
                    total={sortedPayments.length}
                    youAreLender={youAreLender}
                    accessToken={auth.accessToken}
                    refreshToken={auth.refreshToken}
                    onPaymentUpdated={() => void loadAgreementDetail()}
                    formatAmount={formatMoney}
                    onViewProofs={openProofs}
                    loanClosed={isLoanClosed}
                  />
                ))}
              </ScrollView>
            </View>
          )}
        </View>

        <View style={layoutStyles.collateralCard}>
          <View style={layoutStyles.scheduleHeader}>
            <Text style={layoutStyles.scheduleTitle}>Collateral</Text>
            <StatusPill status={agreement.status} />
          </View>
          <View style={layoutStyles.collateralRow}>
            <View style={layoutStyles.collateralIcon}>
              <Ionicons name="folder-outline" size={22} color={colors.mutedText} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={layoutStyles.collateralName} numberOfLines={2}>
                {collateralPrimary}
              </Text>
              {collateralDescription ? (
                <Text style={layoutStyles.collateralDescription} numberOfLines={4}>
                  {collateralDescription}
                </Text>
              ) : null}
            </View>
            {hasCollateral ? <Text style={layoutStyles.collateralAmount}>{formatMoney(principalDisplay)}</Text> : null}
          </View>
          {collateralImageUrls.length > 0 ? (
            <>
              <Pressable
                onPress={() => openProofs(collateralImageUrls, 0, 'Collateral documents')}
                style={({ pressed }) => [layoutStyles.collateralDocBtn, pressed && payRowStyles.btnPressed]}
                accessibilityRole="button"
                accessibilityLabel="View collateral documents"
              >
                <Ionicons name="document-text-outline" size={18} color={colors.primary} />
                <Text style={layoutStyles.collateralDocBtnText}>
                  View document{collateralImageUrls.length > 1 ? 's' : ''}
                </Text>
                <Text style={layoutStyles.collateralDocBtnCount}>{collateralImageUrls.length}</Text>
              </Pressable>
              <Pressable
                onPress={() => openProofs(collateralImageUrls, 0, 'Collateral documents')}
                style={({ pressed }) => [layoutStyles.collateralPhotoTap, pressed && payRowStyles.btnPressed]}
                accessibilityRole="button"
                accessibilityLabel="Preview collateral image"
              >
                <Image
                  source={{ uri: collateralImageUrls[0] }}
                  style={layoutStyles.collateralPhotoInner}
                  resizeMode="cover"
                />
              </Pressable>
            </>
          ) : null}
          {hasCollateral ? (
            <Text style={layoutStyles.collateralFoot}>Principal covered under this agreement</Text>
          ) : (
            <Text style={layoutStyles.collateralFoot}>Add collateral details when you formalize security.</Text>
          )}
        </View>

        {youAreLender && agreement.status !== 'Completed' && !isLoanClosed ? (
          <View style={layoutStyles.loanCloseCard}>
            <View style={layoutStyles.loanCloseHead}>
              <View style={layoutStyles.loanCloseIcon}>
                <Ionicons name="shield-checkmark-outline" size={20} color={colors.warningText} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={layoutStyles.loanCloseTitle}>Close / settle this loan</Text>
                <Text style={layoutStyles.loanCloseSub}>
                  Finalize the agreement after review. Pending installments will be settled.
                </Text>
              </View>
            </View>
            <View style={layoutStyles.loanCloseMetaRow}>
              <Text style={layoutStyles.loanCloseMeta}>
                Outstanding: <Text style={layoutStyles.loanCloseMetaStrong}>{formatMoney(remainingDisplay)}</Text>
              </Text>
              <Text style={layoutStyles.loanCloseMeta}>
                Pending installments:{' '}
                <Text style={layoutStyles.loanCloseMetaStrong}>{pendingInstallments}</Text>
              </Text>
            </View>
            <Pressable
              style={({ pressed }) => [layoutStyles.loanCloseBtn, pressed && payRowStyles.btnPressed]}
              onPress={() =>
                navigation.navigate('LoanClosing', {
                  agreementId: agreement.id,
                  borrowerName: agreement.borrower.name,
                  outstandingAmount: remainingDisplay,
                  pendingInstallments,
                })
              }
            >
              <Text style={layoutStyles.loanCloseBtnText}>Review and close loan</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.white} />
            </Pressable>
          </View>
        ) : null}
      </RefreshableScrollView>

      <InAppProofViewer
        visible={proofViewer != null}
        urls={proofViewer?.urls ?? []}
        initialIndex={proofViewer?.index ?? 0}
        title={proofViewer?.title ?? 'Document'}
        onClose={() => setProofViewer(null)}
      />

      <Modal
        visible={loanFlagConfirmOpen && !isLoanClosed}
        transparent
        animationType="fade"
        onRequestClose={() => !loanFlagBusy && setLoanFlagConfirmOpen(false)}
      >
        <View style={revertModalStyles.root}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => !loanFlagBusy && setLoanFlagConfirmOpen(false)}
            accessibilityLabel="Close flag dialog"
          />
          <View style={revertModalStyles.card}>
            <View style={revertModalStyles.cardHeader}>
              <View style={revertModalStyles.iconWrap}>
                <Ionicons name="flag-outline" size={22} color={colors.primary} />
              </View>
              <Text style={revertModalStyles.title}>
                {loanFlagged ? 'Remove loan flag?' : 'Flag this loan?'}
              </Text>
            </View>
            <Text style={revertModalStyles.body}>
              {loanFlagged
                ? 'This loan will no longer be highlighted as flagged. You can flag it again anytime.'
                : 'Flagged loans are highlighted in your agreements list for easier follow-up. You can remove the flag later.'}
            </Text>
            <View style={revertModalStyles.actions}>
              <Pressable
                onPress={() => setLoanFlagConfirmOpen(false)}
                disabled={loanFlagBusy}
                style={({ pressed }) => [revertModalStyles.btnSecondary, pressed && payRowStyles.btnPressed]}
              >
                <Text style={revertModalStyles.btnSecondaryText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => void submitLoanFlagToggle()}
                disabled={loanFlagBusy}
                style={({ pressed }) => [
                  {
                    flex: 1,
                    paddingVertical: 14,
                    borderRadius: 12,
                    backgroundColor: colors.primary,
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: 48,
                  },
                  pressed && payRowStyles.btnPressed,
                ]}
              >
                {loanFlagBusy ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.white }}>
                    {loanFlagged ? 'Remove flag' : 'Flag loan'}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function makeDetailStyles(colors: AppColors) {
  return StyleSheet.create({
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
}

function makeStepperStyles(colors: AppColors) {
  return StyleSheet.create({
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
}

function makePayRowStyles(colors: AppColors) {
  return StyleSheet.create({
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
  nodeOverdue: { borderColor: colors.danger, borderWidth: 2, backgroundColor: colors.dangerSoft },
  connector: { width: 3, flex: 1, minHeight: 24, marginTop: 2, marginBottom: 2, borderRadius: 2 },
  body: { flex: 1, paddingBottom: 16, paddingLeft: 6 },
  bodyBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  titleRowRight: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  editIconBtn: { padding: 6, borderRadius: 10, backgroundColor: colors.primarySoft },
  payTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  payDate: { fontSize: 13, color: colors.mutedText, marginTop: 3 },
  payType: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    marginTop: 4,
    textTransform: 'capitalize',
  },
  payAmount: { fontSize: 15, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
  detailBlock: { marginTop: 10, gap: 8 },
  amountSummaryGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  amountSummaryItem: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.surface,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  amountSummaryLabel: {
    fontSize: 11,
    color: colors.mutedText,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  amountSummaryValue: {
    marginTop: 3,
    fontSize: 13,
    color: colors.text,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  detailLine: { fontSize: 13, lineHeight: 19 },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 2,
  },
  detailKey: { color: colors.mutedText, fontWeight: '600' },
  detailVal: { color: colors.text, fontWeight: '600' },
  partialBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 999,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warningText,
  },
  partialBadgeText: { fontSize: 11, fontWeight: '700', color: colors.warningText },
  detailMuted: { fontSize: 12, color: colors.mutedText, fontStyle: 'italic' },
  closedLoanHint: { fontSize: 12, color: colors.mutedText, fontWeight: '600' },
  actionRow: { marginTop: 12, gap: 8 },
  btnProof: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.white,
  },
  btnProofText: { fontSize: 14, fontWeight: '700', color: colors.primary },
  btnProofSub: { fontSize: 11, color: colors.mutedText, fontWeight: '600', marginTop: 2 },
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
  verifyBlock: { marginTop: 12, gap: 10, padding: 12, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  verifyTitle: { fontSize: 12, fontWeight: '800', color: colors.text, textTransform: 'uppercase', letterSpacing: 0.5 },
  verifyHint: { fontSize: 12, color: colors.mutedText, lineHeight: 17 },
  btnVerifySubmit: {
    marginTop: 4,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnVerifySubmitText: { fontSize: 15, fontWeight: '700', color: colors.white },
  revertIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    marginTop: 4,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(220,90,90,0.45)',
    backgroundColor: colors.dangerSoft,
  },
  revertIconText: { fontSize: 12, fontWeight: '700', color: colors.danger },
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
  rowInlineEdit: { flexDirection: 'column', width: '100%', alignSelf: 'stretch' },
  inlineEditShell: {
    flex: 1,
    width: '100%',
    minWidth: 0,
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    marginVertical: 6,
  },
  inlineEditKb: { width: '100%' },
  inlineBackBtn: {
    paddingVertical: 6,
    paddingRight: 10,
    marginLeft: -4,
    borderRadius: 10,
  },
  inlineEditScroll: { maxHeight: 520 },
  });
}

function makeEditModalStyles(colors: AppColors) {
  return StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    maxHeight: '88%',
    backgroundColor: colors.white,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    ...Platform.select({
      ios: {
        shadowColor: colors.cardShadow,
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.18,
        shadowRadius: 24,
      },
      android: { elevation: 8 },
      default: {},
    }),
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  title: { fontSize: 18, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  subtitle: { fontSize: 13, color: colors.mutedText, marginTop: 4, fontWeight: '600' },
  closeBtn: { padding: 4, marginTop: -4 },
  scroll: { maxHeight: 440 },
  scrollContent: { paddingHorizontal: 18, paddingBottom: 20, paddingTop: 14, gap: 0 },
  fieldLabel: { fontSize: 12, fontWeight: '800', color: colors.text, textTransform: 'uppercase', letterSpacing: 0.5 },
  fieldHint: { fontSize: 12, color: colors.mutedText, marginTop: 6, lineHeight: 17 },
  thumbGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  thumbWrap: {
    width: 76,
    height: 76,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    position: 'relative',
  },
  thumbHit: { width: '100%', height: '100%' },
  thumbImage: { width: '100%', height: '100%' },
  thumbLoading: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbRemove: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 12,
  },
  emptyThumbs: {
    fontSize: 13,
    color: colors.mutedText,
    fontStyle: 'italic',
    marginTop: 10,
  },
  addImageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySoft,
  },
  addImageBtnText: { fontSize: 14, fontWeight: '700', color: colors.primary },
  remarkLabelSpacing: { marginTop: 18 },
  remarkInput: {
    marginTop: 8,
    minHeight: 96,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
    alignItems: 'center',
  },
  btnSecondary: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    backgroundColor: colors.white,
  },
  btnSecondaryText: { fontSize: 15, fontWeight: '700', color: colors.mutedText },
  btnPrimary: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: colors.primary,
  },
  btnPrimaryDisabled: { opacity: 0.5 },
  btnPrimaryText: { fontSize: 15, fontWeight: '700', color: colors.white },
  });
}

function makeAgreementDetailLayoutStyles(colors: AppColors) {
  return StyleSheet.create({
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
  collateralDescription: { marginTop: 6, fontSize: 12, color: colors.mutedText, lineHeight: 18 },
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
  collateralDocBtn: {
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    backgroundColor: colors.primarySoft,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  collateralDocBtnText: { flex: 1, fontSize: 13, fontWeight: '700', color: colors.primary },
  collateralDocBtnCount: {
    minWidth: 24,
    textAlign: 'center',
    borderRadius: 999,
    overflow: 'hidden',
    paddingVertical: 2,
    paddingHorizontal: 8,
    fontSize: 12,
    fontWeight: '800',
    color: colors.primary,
    backgroundColor: colors.white,
  },
  collateralPhotoTap: {
    width: '100%',
    height: 180,
    borderRadius: 14,
    marginTop: 12,
    overflow: 'hidden',
    backgroundColor: colors.border,
  },
  collateralPhotoInner: { width: '100%', height: '100%' },
  loanCloseCard: {
    backgroundColor: colors.pistaSoft,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.pistaDeep,
    gap: 10,
  },
  loanCloseHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  loanCloseIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderWidth: 1,
    borderColor: colors.pistaDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loanCloseTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  loanCloseSub: { fontSize: 12, color: colors.mutedText, lineHeight: 18, marginTop: 2 },
  loanCloseMetaRow: { gap: 2 },
  loanCloseMeta: { fontSize: 12, color: colors.text },
  loanCloseMetaStrong: { fontWeight: '800' },
  loanCloseBtn: {
    marginTop: 2,
    backgroundColor: colors.pistaDeep,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  loanCloseBtnText: { fontSize: 14, fontWeight: '800', color: colors.white },
  closedPillRow: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  closedPillHint: { fontSize: 12, color: colors.mutedText, fontWeight: '600' },
  });
}

function makeRevertModalStyles(colors: AppColors) {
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
}

function makeTenureStyles(colors: AppColors) {
  return StyleSheet.create({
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
}
