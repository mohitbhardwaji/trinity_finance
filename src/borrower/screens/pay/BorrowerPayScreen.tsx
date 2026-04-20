import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { setAuthTokens } from '../../../store/agreementsSlice';
import {
  getLoansWithLenderNameForBorrowerWithRefresh,
  getPaymentsWithRefresh,
  type BorrowerLenderOption,
  type GetPaymentsPagination,
  type GetPaymentsRow,
} from '../../../auth/api';
import type { BorrowerPayStackParamList } from '../../navigation/types';
import { useErrorToast } from '../../../components/ErrorToastProvider';
import { buildAppRefreshControl } from '../../../components/AppRefreshControl';
import { RefreshableFlatList } from '../../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../../hooks/usePullToRefresh';
import type { AppColors } from '../../../theme/colors';
import { useSharedStyles, useTheme } from '../../../theme';
import { formatInr } from '../../../utils/currency';
import { formatDueLabel } from '../../../lender/utils/lenderHomeLists';

function isDueOverdue(dueDateIso: string): boolean {
  const t = dueDateIso.trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(t)) return false;
  const day = t.slice(0, 10);
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  return day < `${y}-${m}-${d}`;
}

const PAYMENTS_PAGE_SIZE = 20;

type PaymentsPagination = GetPaymentsPagination & { has_next?: boolean; total_pages?: number };

function mergePaymentsById(prev: GetPaymentsRow[], incoming: GetPaymentsRow[]): GetPaymentsRow[] {
  const byId = new Map<string, GetPaymentsRow>();
  for (const p of prev) byId.set(p.id, p);
  for (const p of incoming) byId.set(p.id, p);
  return Array.from(byId.values()).sort((a, b) => a.due_date.localeCompare(b.due_date));
}

function readPaymentsHasNextPage(
  pageRows: GetPaymentsRow[],
  pagination: PaymentsPagination | undefined,
  limit: number,
): boolean {
  if (!pagination) return pageRows.length >= limit;
  if (pagination.hasNextPage === true || pagination.has_next === true) return true;
  const totalPages = pagination.totalPages ?? pagination.total_pages;
  if (typeof pagination.page === 'number' && typeof totalPages === 'number' && totalPages > 0) {
    return pagination.page < totalPages;
  }
  return pageRows.length >= limit;
}

function statusPillStyle(verification: string, colors: AppColors) {
  const v = verification.toLowerCase();
  if (v === 'pending') {
    return { bg: colors.pendingSoft, text: colors.warningText, label: 'Awaiting verification' };
  }
  if (v === 'verified' || v === 'approved') {
    return { bg: colors.successSoft, text: colors.successPillText, label: 'Verified' };
  }
  return { bg: colors.purpleSoft, text: colors.purple, label: verification.replace(/_/g, ' ') };
}

export function parseAmountInput(s: string): number | null {
  const n = Number(String(s).replace(/,/g, '').trim());
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

export type ProofSlot = {
  id: string;
  localUri: string;
  publicUrl: string | null;
  uploading: boolean;
};

export function makeBorrowerPayStyles(colors: AppColors) {
  return StyleSheet.create({
    pageHeader: { gap: 8, marginBottom: 4 },
    lenderField: { gap: 6, marginBottom: 4 },
    lenderDropdown: { width: '100%' },
    lenderDropdownDisabled: { opacity: 0.65 },
    lenderDropdownTextCol: { flex: 1 },
    lenderModalCard: { maxHeight: '72%' },
    lenderModalList: { maxHeight: 360 },
    lenderModalRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    lenderModalRowText: { flex: 1 },
    lenderModalRowActive: { backgroundColor: colors.primarySoft },
    loadingWrap: {
      paddingVertical: 40,
      alignItems: 'center',
      gap: 14,
    },
    loadingLabel: { fontSize: 14, color: colors.mutedText, fontWeight: '600' },
    emptyCard: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 24,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.border,
    },
    emptyIconWrap: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },
    emptyTitle: { fontSize: 17, fontWeight: '800', color: colors.text, textAlign: 'center' },
    emptyBody: {
      marginTop: 8,
      fontSize: 14,
      color: colors.mutedText,
      lineHeight: 21,
      textAlign: 'center',
    },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 8,
    },
    countBadge: {
      minWidth: 28,
      height: 28,
      paddingHorizontal: 8,
      borderRadius: 14,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    countBadgeText: { fontSize: 13, fontWeight: '800', color: colors.primary },
    paymentCard: {
      flexDirection: 'row',
      backgroundColor: colors.white,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
      shadowColor: colors.cardShadow,
      shadowOpacity: 0.06,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 2 },
      elevation: 2,
    },
    paymentCardSelected: {
      borderColor: colors.primaryBorder,
      backgroundColor: colors.cardInnerTint,
    },
    paymentCardOverdue: {
      borderColor: 'rgba(239,68,68,0.25)',
    },
    selectionBar: {
      width: 4,
      backgroundColor: colors.border,
    },
    selectionBarActive: {
      backgroundColor: colors.primary,
    },
    paymentCardInner: {
      flex: 1,
      paddingVertical: 14,
      paddingHorizontal: 14,
      gap: 10,
    },
    paymentCardTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: 12,
    },
    paymentCardTitles: { flex: 1, gap: 6 },
    loanTitle: { fontSize: 16, fontWeight: '700', color: colors.text, lineHeight: 22 },
    dueRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    dueText: { fontSize: 12, fontWeight: '600', color: colors.mutedText, flex: 1 },
    dueTextOverdue: { color: colors.danger },
    amountBlock: { alignItems: 'flex-end', gap: 8 },
    amountValue: { fontSize: 18, fontWeight: '800', color: colors.text },
    radioOuter: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 2,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.white,
    },
    radioOuterSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    paymentMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 8,
    },
    typeCaps: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.mutedText,
      textTransform: 'capitalize',
    },
    remainingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    remainingText: { fontSize: 12, color: colors.mutedText, flex: 1 },
    summaryPanel: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: colors.primarySoft,
      borderRadius: 16,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
    },
    summaryPanelIcon: {
      width: 48,
      height: 48,
      borderRadius: 14,
      backgroundColor: colors.white,
      alignItems: 'center',
      justifyContent: 'center',
    },
    summaryPanelBody: { flex: 1, gap: 2 },
    summaryPanelLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.primaryMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
    },
    summaryPanelAmount: { fontSize: 24, fontWeight: '800', color: colors.text },
    summaryPanelSub: { fontSize: 13, color: colors.mutedText, marginTop: 2 },
    formCard: {
      backgroundColor: colors.white,
      borderRadius: 20,
      padding: 18,
      gap: 12,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: colors.cardShadow,
      shadowOpacity: 0.05,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 3 },
      elevation: 3,
      marginTop: 4,
    },
    formCardTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
    formCardHint: { fontSize: 13, color: colors.mutedText, lineHeight: 19, marginBottom: 4 },
    noteInput: {
      minHeight: 88,
      paddingTop: 12,
    },
    attachRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      padding: 12,
      backgroundColor: colors.surface,
    },
    attachIcon: {
      width: 44,
      height: 44,
      borderRadius: 12,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    attachTextCol: { flex: 1, gap: 2 },
    attachTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
    attachSub: { fontSize: 12, color: colors.mutedText },
    proofList: { gap: 12, marginBottom: 4 },
    proofItemCard: {
      borderRadius: 14,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.white,
    },
    proofItemFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: colors.surface,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    proofItemLabel: { fontSize: 13, fontWeight: '700', color: colors.mutedText },
    proofRemoveBtn: { flex: 0, paddingVertical: 8, paddingHorizontal: 14 },
    addAnotherRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      borderRadius: 14,
      padding: 12,
      backgroundColor: colors.primarySoft,
      marginTop: 4,
    },
    previewImageWrap: { position: 'relative' },
    previewImageHit: { width: '100%' },
    previewImage: { width: '100%', height: 180, backgroundColor: colors.surface },
    previewUploading: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.45)',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
    },
    previewUploadingText: { color: colors.white, fontSize: 14, fontWeight: '700' },
    previewBtnDanger: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
    },
    previewBtnDangerText: { fontSize: 14, fontWeight: '700', color: colors.danger },
    submitBtn: {
      marginTop: 8,
      borderRadius: 14,
      paddingVertical: 14,
    },
    submitBtnDisabled: { opacity: 0.45 },
    submitTextDisabled: { opacity: 0.9 },
    footnote: {
      fontSize: 11,
      color: colors.mutedText,
      lineHeight: 16,
      textAlign: 'center',
      marginTop: 4,
      paddingHorizontal: 8,
    },
  });
}

export function BorrowerPayScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<BorrowerPayStackParamList>>();
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const styles = useMemo(() => makeBorrowerPayStyles(colors), [colors]);
  const dispatch = useAppDispatch();
  const { currentUserId, auth } = useAppSelector(s => s);
  const { showErrorToast } = useErrorToast();
  const [payments, setPayments] = useState<GetPaymentsRow[]>([]);
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [paymentsHasNext, setPaymentsHasNext] = useState(false);
  const [loadingMorePayments, setLoadingMorePayments] = useState(false);
  const [loading, setLoading] = useState(true);
  const [lenderOptions, setLenderOptions] = useState<BorrowerLenderOption[]>([]);
  const [selectedLenderId, setSelectedLenderId] = useState<string | null>(null);
  const [lendersLoading, setLendersLoading] = useState(true);
  const [lenderPickerOpen, setLenderPickerOpen] = useState(false);

  const fetchLenders = useCallback(async () => {
    if (!auth.accessToken || !auth.refreshToken || !currentUserId?.trim()) {
      setLenderOptions([]);
      setSelectedLenderId(null);
      setLendersLoading(false);
      return;
    }
    setLendersLoading(true);
    try {
      const result = await getLoansWithLenderNameForBorrowerWithRefresh(
        { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
        currentUserId.trim(),
      );

      dispatch(
        setAuthTokens({
          accessToken: result.session.accessToken,
          refreshToken: result.session.refreshToken,
        }),
      );
      setLenderOptions(result.lenders);
      setSelectedLenderId(prev => {
        if (prev && result.lenders.some(l => l.lender_id === prev)) return prev;
        return result.lenders[0]?.lender_id ?? null;
      });
    } catch (e) {
      setLenderOptions([]);
      setSelectedLenderId(null);
      showErrorToast(e instanceof Error ? e.message : 'Unable to load lenders');
    } finally {
      setLendersLoading(false);
    }
  }, [auth.accessToken, auth.refreshToken, currentUserId, dispatch, showErrorToast]);

  useEffect(() => {
    void fetchLenders();
  }, [fetchLenders]);

  const fetchPaymentsPage = useCallback(
    async (
      session: { accessToken: string; refreshToken: string },
      pageNum: number,
      mode: 'replace' | 'append',
    ) => {
      const lenderId = selectedLenderId?.trim();
      if (!lenderId) {
        setPayments([]);
        setPaymentsHasNext(false);
        setPaymentsPage(1);
        return;
      }
      const result = await getPaymentsWithRefresh(
        { accessToken: session.accessToken, refreshToken: session.refreshToken },
        { status: 'pending', lender_id: lenderId, page: pageNum, limit: PAYMENTS_PAGE_SIZE },
      );
      dispatch(
        setAuthTokens({
          accessToken: result.session.accessToken,
          refreshToken: result.session.refreshToken,
        }),
      );
      const rows = result.data.data;
      const pag = result.data.pagination as PaymentsPagination | undefined;
      setPayments(prev =>
        mode === 'replace'
          ? [...rows].sort((a, b) => a.due_date.localeCompare(b.due_date))
          : mergePaymentsById(prev, rows),
      );
      setPaymentsHasNext(readPaymentsHasNextPage(rows, pag, PAYMENTS_PAGE_SIZE));
      setPaymentsPage(pageNum);
    },
    [selectedLenderId, dispatch],
  );

  const reloadPayments = useCallback(
    async (
      session: { accessToken: string; refreshToken: string },
      options?: { showLoading?: boolean },
    ) => {
      const lenderId = selectedLenderId?.trim();
      if (!lenderId) {
        setPayments([]);
        setPaymentsHasNext(false);
        setPaymentsPage(1);
        if (options?.showLoading) setLoading(false);
        return;
      }
      const showLoading = options?.showLoading ?? false;
      if (showLoading) setLoading(true);
      try {
        await fetchPaymentsPage(session, 1, 'replace');
      } catch (e) {
        setPayments([]);
        setPaymentsHasNext(false);
        setPaymentsPage(1);
        showErrorToast(e instanceof Error ? e.message : 'Unable to load payments');
      } finally {
        if (showLoading) setLoading(false);
      }
    },
    [selectedLenderId, fetchPaymentsPage, showErrorToast],
  );

  const loadMorePayments = useCallback(async () => {
    if (!paymentsHasNext || loadingMorePayments || loading) return;
    if (!auth.accessToken || !auth.refreshToken || !selectedLenderId?.trim()) return;
    setLoadingMorePayments(true);
    try {
      await fetchPaymentsPage(
        { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
        paymentsPage + 1,
        'append',
      );
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Unable to load more payments');
    } finally {
      setLoadingMorePayments(false);
    }
  }, [
    auth.accessToken,
    auth.refreshToken,
    fetchPaymentsPage,
    loading,
    loadingMorePayments,
    paymentsHasNext,
    paymentsPage,
    selectedLenderId,
    showErrorToast,
  ]);

  useEffect(() => {
    if (!auth.accessToken || !auth.refreshToken || !selectedLenderId?.trim()) {
      setPayments([]);
      setLoading(false);
      return;
    }
    void reloadPayments(
      { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
      { showLoading: true },
    );
  }, [auth.accessToken, auth.refreshToken, selectedLenderId, reloadPayments]);

  const refreshPayScreen = useCallback(async () => {
    if (!auth.accessToken || !auth.refreshToken || !currentUserId?.trim()) return;
    let session = { accessToken: auth.accessToken, refreshToken: auth.refreshToken };
    try {
      const lr = await getLoansWithLenderNameForBorrowerWithRefresh(session, currentUserId.trim());
      session = lr.session;
      dispatch(setAuthTokens(session));
      setLenderOptions(lr.lenders);
      const preferred =
        selectedLenderId && lr.lenders.some(l => l.lender_id === selectedLenderId)
          ? selectedLenderId
          : lr.lenders[0]?.lender_id ?? null;
      setSelectedLenderId(preferred);
      if (!preferred?.trim()) {
        setPayments([]);
        setPaymentsHasNext(false);
        setPaymentsPage(1);
        return;
      }
      const pay = await getPaymentsWithRefresh(session, {
        status: 'pending',
        lender_id: preferred.trim(),
        page: 1,
        limit: PAYMENTS_PAGE_SIZE,
      });
      dispatch(setAuthTokens(pay.session));
      const rows = pay.data.data;
      const pag = pay.data.pagination as PaymentsPagination | undefined;
      setPayments([...rows].sort((a, b) => a.due_date.localeCompare(b.due_date)));
      setPaymentsHasNext(readPaymentsHasNextPage(rows, pag, PAYMENTS_PAGE_SIZE));
      setPaymentsPage(1);
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Unable to refresh');
    }
  }, [
    auth.accessToken,
    auth.refreshToken,
    currentUserId,
    dispatch,
    selectedLenderId,
    showErrorToast,
  ]);

  const { refreshing, onRefresh } = usePullToRefresh(refreshPayScreen);

  const selectedLender = useMemo(
    () => lenderOptions.find(l => l.lender_id === selectedLenderId) ?? null,
    [lenderOptions, selectedLenderId],
  );

  useFocusEffect(
    useCallback(() => {
      if (!auth.accessToken || !auth.refreshToken || !selectedLenderId?.trim()) return;
      void reloadPayments(
        { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
        { showLoading: false },
      );
    }, [auth.accessToken, auth.refreshToken, selectedLenderId, reloadPayments]),
  );

  const listHeader = useMemo(
    () => (
      <>
        <View style={styles.pageHeader}>
          <Text style={sharedStyles.pageTitle}>Record payment</Text>
          <Text style={sharedStyles.pageSubTitle}>
            Choose a due payment below to enter what you paid, add a note, and attach receipts for your lender to
            verify.
          </Text>
        </View>

        <View style={styles.lenderField}>
          <Text style={sharedStyles.inputLabel}>Lender</Text>
          <Pressable
            style={[
              sharedStyles.filterDropdown,
              styles.lenderDropdown,
              (lendersLoading || lenderOptions.length === 0) && styles.lenderDropdownDisabled,
            ]}
            onPress={() => {
              if (!lendersLoading && lenderOptions.length > 0) setLenderPickerOpen(true);
            }}
            disabled={lendersLoading || lenderOptions.length === 0}
            accessibilityRole="button"
            accessibilityLabel="Choose lender"
          >
            <Ionicons name="business-outline" size={22} color={colors.primary} />
            <View style={styles.lenderDropdownTextCol}>
              <Text style={sharedStyles.filterDropdownLabel} numberOfLines={1}>
                {lendersLoading
                  ? 'Loading lenders…'
                  : selectedLender
                    ? selectedLender.lender_name
                    : lenderOptions.length === 0
                      ? 'No lenders'
                      : 'Select lender'}
              </Text>
              <Text style={sharedStyles.filterDropdownSub}>
                {lendersLoading
                  ? 'One moment'
                  : lenderOptions.length > 0
                    ? 'Tap to filter payments'
                    : 'No active loans found'}
              </Text>
            </View>
            <Ionicons name="chevron-down" size={18} color={colors.mutedText} />
          </Pressable>
        </View>

        {!lendersLoading && lenderOptions.length > 0 && !loading && payments.length > 0 ? (
          <View style={styles.sectionHead}>
            <Text style={sharedStyles.sectionTitle}>Due payments</Text>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{payments.length}</Text>
            </View>
          </View>
        ) : null}
      </>
    ),
    [lendersLoading, lenderOptions.length, loading, payments.length, selectedLender, sharedStyles, styles],
  );

  const listEmpty = useMemo(() => {
    if (lendersLoading) {
      return (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.loadingLabel}>Loading your lenders…</Text>
        </View>
      );
    }
    if (lenderOptions.length === 0) {
      return (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconWrap}>
            <Ionicons name="people-outline" size={28} color={colors.primary} />
          </View>
          <Text style={styles.emptyTitle}>No lenders yet</Text>
          <Text style={styles.emptyBody}>
            When you have an active loan with a lender, they will appear here so you can record payments for each one.
          </Text>
        </View>
      );
    }
    if (loading) {
      return (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.loadingLabel}>Fetching payments…</Text>
        </View>
      );
    }
    return (
      <View style={styles.emptyCard}>
        <View style={styles.emptyIconWrap}>
          <Ionicons name="checkmark-done-outline" size={28} color={colors.primary} />
        </View>
        <Text style={styles.emptyTitle}>You are all caught up</Text>
        <Text style={styles.emptyBody}>There are no pending instalments for this lender right now.</Text>
      </View>
    );
  }, [
    colors.primary,
    lenderOptions.length,
    lendersLoading,
    loading,
    styles.emptyBody,
    styles.emptyCard,
    styles.emptyIconWrap,
    styles.emptyTitle,
    styles.loadingLabel,
    styles.loadingWrap,
  ]);

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <RefreshableFlatList
        style={sharedStyles.screen}
        data={payments}
        keyExtractor={item => item.id}
        contentContainerStyle={[sharedStyles.listContent, { paddingTop: 8, flexGrow: 1 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        ListFooterComponent={
          loadingMorePayments ? (
            <View style={{ paddingVertical: 16 }}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : null
        }
        onEndReachedThreshold={0.35}
        onEndReached={() => void loadMorePayments()}
        renderItem={({ item: p }) => {
          const title = p.loans?.title?.trim() || 'Loan';
          const overdue = isDueOverdue(p.due_date);
          const pill = statusPillStyle(p.verification_status, colors);

          return (
            <Pressable
              style={[styles.paymentCard, overdue && styles.paymentCardOverdue, { marginBottom: 12 }]}
              onPress={() => {
                const lid = selectedLenderId?.trim();
                if (!lid || !selectedLender) return;
                navigation.navigate('PayInstallment', {
                  lenderId: lid,
                  lenderName: selectedLender.lender_name,
                  payment: p,
                });
              }}
              accessibilityRole="button"
              accessibilityLabel={`${title}, ${formatInr(p.amount)}, due ${p.due_date}. Tap to record payment.`}
            >
              <View style={styles.paymentCardInner}>
                <View style={styles.paymentCardTop}>
                  <View style={styles.paymentCardTitles}>
                    <Text style={styles.loanTitle} numberOfLines={2}>
                      {title}
                    </Text>
                    <View style={styles.dueRow}>
                      <Ionicons
                        name="calendar-outline"
                        size={14}
                        color={overdue ? colors.danger : colors.mutedText}
                      />
                      <Text style={[styles.dueText, overdue && styles.dueTextOverdue]}>
                        {formatDueLabel(p.due_date)}
                        {overdue ? ' · Overdue' : ''}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.amountBlock}>
                    <Text style={styles.amountValue}>{formatInr(p.amount)}</Text>
                    <Ionicons name="chevron-forward" size={22} color={colors.mutedText} />
                  </View>
                </View>

                <View style={styles.paymentMetaRow}>
                  <View style={[sharedStyles.pill, { backgroundColor: pill.bg }]}>
                    <Text style={[sharedStyles.pillText, { color: pill.text }]}>{pill.label}</Text>
                  </View>
                  <Text style={styles.typeCaps}>{p.type}</Text>
                </View>

                {p.loans?.remaining_amount != null ? (
                  <View style={styles.remainingRow}>
                    <Ionicons name="trending-down-outline" size={14} color={colors.mutedText} />
                    <Text style={styles.remainingText}>
                      Loan remaining · {formatInr(p.loans.remaining_amount)}
                    </Text>
                  </View>
                ) : null}
                <Text style={[styles.remainingText, { marginTop: 4, fontWeight: '700', color: colors.primary }]}>
                  Tap to pay or attach proof
                </Text>
              </View>
            </Pressable>
          );
        }}
      />

      <Modal
        visible={lenderPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLenderPickerOpen(false)}
      >
        <Pressable style={sharedStyles.modalBackdrop} onPress={() => setLenderPickerOpen(false)}>
          <Pressable style={[sharedStyles.modalCard, styles.lenderModalCard]} onPress={e => e.stopPropagation()}>
            <Text style={sharedStyles.modalTitle}>Choose lender</Text>
            <ScrollView style={styles.lenderModalList} keyboardShouldPersistTaps="handled">
              {lenderOptions.map(opt => {
                const active = opt.lender_id === selectedLenderId;
                return (
                  <Pressable
                    key={opt.lender_id}
                    style={[
                      sharedStyles.modalRow,
                      styles.lenderModalRow,
                      active && styles.lenderModalRowActive,
                    ]}
                    onPress={() => {
                      setSelectedLenderId(opt.lender_id);
                      setLenderPickerOpen(false);
                    }}
                  >
                    <Text style={[sharedStyles.modalRowText, styles.lenderModalRowText]}>{opt.lender_name}</Text>
                    {active ? <Ionicons name="checkmark-circle" size={22} color={colors.primary} /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
