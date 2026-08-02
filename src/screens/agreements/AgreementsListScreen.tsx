import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { AppColors } from '../../theme/colors';
import { useSharedStyles, useTheme } from '../../theme';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import type { Agreement, AgreementStatus } from '../../types';
import { LoanAgreementCard } from '../../components/agreements/LoanAgreementCard';
import type { AgreementFlowParamList } from '../../navigation/AgreementFlowParamList';
import { useErrorToast } from '../../components/ErrorToastProvider';
import { buildAppRefreshControl } from '../../components/AppRefreshControl';
import { RefreshableScrollView } from '../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import {
  getAgreementsWithRefresh,
  searchBorrowersWithRefresh,
  toggleLoanFlagWithRefresh,
  type AgreementsApiRow,
} from '../../auth/api';
import { dedupeAgreementsById } from '../../lender/utils/lenderHomeLists';
import { setAuthTokens } from '../../store/agreementsSlice';
import { isScrollNearBottom } from '../../utils/scrollPagination';

const AGREEMENTS_BORROWER_PAGE_SIZE = 20;
const AGREEMENTS_PAGE_LIMIT = 20;
/** Wide fixed range for get-agreements (API still requires from/to; no date UI). */
const AGREEMENTS_DATE_FROM = new Date(2000, 0, 1);
const AGREEMENTS_DATE_TO = new Date(2100, 11, 31);

function mergeAgreementBorrowerOptions(
  prev: Array<{ id: string; name: string }>,
  incoming: Array<{ id: string; name: string }>,
) {
  const seen = new Set(prev.map(b => b.id));
  const out = [...prev];
  for (const b of incoming) {
    if (!seen.has(b.id)) {
      seen.add(b.id);
      out.push(b);
    }
  }
  return out;
}

/** Verified/paid installment count for the list progress bar. */
function resolveCompletedInstallments(
  r: AgreementsApiRow,
  total: number,
  status: AgreementStatus,
): number {
  if (status === 'Completed') return total;

  const clamp = (n: number) => Math.max(0, Math.min(total, Math.round(n)));

  const rawCompleted = Number(r.completed_installments);
  const hasCompleted = Number.isFinite(rawCompleted) && r.completed_installments != null;
  const rawRemaining = Number(r.remaining_installments);
  const hasRemaining = Number.isFinite(rawRemaining) && r.remaining_installments != null;
  const rawProgress = Number(r.progress);
  const hasProgress = Number.isFinite(rawProgress) && r.progress != null;

  // Prefer an explicit positive completed count (verified installments).
  if (hasCompleted && rawCompleted > 0) {
    if (hasRemaining && rawRemaining > 0 && rawCompleted >= total) {
      return clamp(total - rawRemaining);
    }
    return clamp(rawCompleted);
  }

  // completed is 0/missing — derive from remaining when some installments are still due
  // (e.g. 1 of 2 verified → remaining 1 → completed 1 → half bar).
  // Do not treat remaining=0 alone as "all paid" on open loans (unreliable default).
  if (hasRemaining && rawRemaining > 0 && rawRemaining <= total) {
    return clamp(total - rawRemaining);
  }

  // progress may be 0–1 or 0–100
  if (hasProgress && rawProgress > 0) {
    const ratio = rawProgress > 1 ? rawProgress / 100 : rawProgress;
    return clamp(ratio * total);
  }

  if (hasCompleted) return 0;
  return 0;
}

function summarizeAgreements(agreements: Agreement[]) {
  let fullyPaid = 0;
  let active = 0;
  for (const a of agreements) {
    const done = a.completedInstallments ?? 0;
    const total = Math.max(1, a.timelineMonths || 0);
    // Installment progress only — never is_closed / loan-closed flag.
    if (done >= total) fullyPaid += 1;
    else active += 1;
  }
  return {
    total: agreements.length,
    fullyPaid,
    active,
  };
}

function isFullyPaid(a: Agreement): boolean {
  const done = a.completedInstallments ?? 0;
  const total = Math.max(1, a.timelineMonths || 0);
  return done >= total;
}

function makeAgreementsListStyles(colors: AppColors) {
  return StyleSheet.create({
  filterSection: {
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    padding: 10,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: 'rgba(59,111,182,0.12)',
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  filterSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  filterSectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.2,
  },
  filterSectionHint: {
    fontSize: 10,
    color: colors.mutedText,
    marginTop: 2,
    fontWeight: '500',
  },
  countPill: {
    backgroundColor: colors.white,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 10,
    alignItems: 'center',
    minWidth: 56,
    borderWidth: 1,
    borderColor: 'rgba(59,111,182,0.15)',
  },
  countPillText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  countPillLabel: {
    fontSize: 8,
    fontWeight: '600',
    color: colors.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 0,
  },
  listSummaryHeader: {
    marginTop: 4,
    marginBottom: 14,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  listSummaryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  listSummaryTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.3,
  },
  listSummaryHint: {
    fontSize: 11,
    color: colors.mutedText,
    fontWeight: '500',
    marginTop: -4,
  },
  listSummaryTotal: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  listSummaryStats: {
    flexDirection: 'row',
    gap: 8,
  },
  listSummaryStat: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  listSummaryStatNum: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  listSummaryStatNumAccent: {
    color: colors.cardAccentDeep,
  },
  listSummaryStatNumMuted: {
    color: colors.primary,
  },
  listSummaryStatLabel: {
    marginTop: 2,
    fontSize: 9,
    fontWeight: '700',
    color: colors.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  filterTilesRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  filterTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 6,
    minHeight: 56,
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 1,
  },
  filterTileActive: {
    borderColor: colors.primary,
    borderWidth: 1.5,
    backgroundColor: colors.purpleSoft,
    shadowColor: colors.primary,
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
  },
  filterTilePressed: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
  filterIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterIconCircleActive: {
    backgroundColor: colors.primary,
  },
  filterTileText: {
    flex: 1,
    minWidth: 0,
  },
  filterTileLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.45,
  },
  filterTileValue: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
    marginTop: 2,
  },
  filterTileValueActive: {
    color: colors.primary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  modalCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    paddingTop: 12,
    paddingBottom: 6,
    maxHeight: '72%',
    shadowColor: colors.cardShadow,
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalHeaderIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  modalSubtitle: {
    fontSize: 11,
    color: colors.mutedText,
    marginTop: 2,
    lineHeight: 15,
  },
  modalScroll: {
    maxHeight: 520,
    paddingTop: 4,
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginHorizontal: 6,
    marginVertical: 1,
    borderRadius: 10,
    gap: 8,
  },
  modalRowSelected: {
    backgroundColor: colors.primarySoft,
  },
  modalRowText: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
    fontWeight: '500',
  },
  modalRowTextSelected: {
    fontWeight: '700',
    color: colors.primary,
  },
  loadingText: { textAlign: 'center', color: colors.mutedText, marginTop: 14, marginBottom: 6, fontSize: 13 },
  agreementsFooterLoad: { paddingVertical: 18, alignItems: 'center' },
  flagConfirmBody: {
    fontSize: 14,
    color: colors.mutedText,
    lineHeight: 21,
    paddingHorizontal: 14,
    paddingBottom: 16,
  },
  flagConfirmActions: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  flagConfirmBtnSecondary: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    backgroundColor: colors.white,
  },
  flagConfirmBtnSecondaryText: { fontSize: 15, fontWeight: '700', color: colors.text },
  flagConfirmBtnPrimary: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  flagConfirmBtnPrimaryText: { fontSize: 15, fontWeight: '700', color: colors.white },
  });
}

function FilterTile({
  icon,
  label,
  value,
  active,
  onPress,
  colors,
  styles,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: string;
  active: boolean;
  onPress: () => void;
  colors: AppColors;
  styles: ReturnType<typeof makeAgreementsListStyles>;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.filterTile,
        active && styles.filterTileActive,
        pressed && styles.filterTilePressed,
      ]}
    >
      <View style={[styles.filterIconCircle, active && styles.filterIconCircleActive]}>
        <Ionicons
          name={icon}
          size={16}
          color={active ? colors.white : colors.primary}
        />
      </View>
      <View style={styles.filterTileText}>
        <Text style={styles.filterTileLabel}>{label}</Text>
        <Text
          style={[styles.filterTileValue, active && styles.filterTileValueActive]}
          numberOfLines={1}
        >
          {value}
        </Text>
      </View>
      <Ionicons
        name="chevron-down"
        size={15}
        color={active ? colors.primary : colors.mutedText}
      />
    </Pressable>
  );
}

export function AgreementsListScreen() {
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const styles = useMemo(() => makeAgreementsListStyles(colors), [colors]);
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<AgreementFlowParamList, 'AgreementsList'>>();
  const lockedRole = route.params?.lockedRole;
  const dispatch = useAppDispatch();
  const { auth, currentUserId } = useAppSelector(s => s);
  const { showErrorToast } = useErrorToast();
  const [borrowerFilterId, setBorrowerFilterId] = useState<'All' | string>('All');
  const [statusFilter, setStatusFilter] = useState<AgreementStatus | 'All'>('Active');
  const [picker, setPicker] = useState<null | 'borrower' | 'status'>(null);
  const [borrowerOptions, setBorrowerOptions] = useState<Array<{ id: string; name: string }>>([]);
  const [loadingBorrowers, setLoadingBorrowers] = useState(false);
  const [borrowerOptionsPage, setBorrowerOptionsPage] = useState(1);
  const [borrowerOptionsHasMore, setBorrowerOptionsHasMore] = useState(false);
  const [loadingMoreBorrowerOptions, setLoadingMoreBorrowerOptions] = useState(false);
  const [rows, setRows] = useState<Agreement[]>([]);
  const [loadingRows, setLoadingRows] = useState(false);
  const [agreementsPage, setAgreementsPage] = useState(1);
  const [agreementsHasMore, setAgreementsHasMore] = useState(false);
  const [agreementsTotal, setAgreementsTotal] = useState(0);
  const [summary, setSummary] = useState({
    total: 0,
    fullyPaid: 0,
    active: 0,
  });
  const [loadingMoreRows, setLoadingMoreRows] = useState(false);
  const [flagModalAgreement, setFlagModalAgreement] = useState<Agreement | null>(null);
  const [flagToggleBusy, setFlagToggleBusy] = useState(false);
  const hasLoadedAgreementsRef = React.useRef(false);

  const partyOptions = borrowerOptions;

  const selectedBorrowerSub =
    borrowerFilterId === 'All'
      ? 'Everyone'
      : partyOptions.find(p => p.id === borrowerFilterId)?.name ?? 'Selected';

  const statusDisplay =
    statusFilter === 'All' ? 'All statuses' : statusFilter;

  const statuses: (AgreementStatus | 'All')[] = ['All', 'Active', 'Completed', 'Overdue', 'Disputed'];

  const borrowerFilterActive = borrowerFilterId !== 'All';
  const statusFilterActive = statusFilter !== 'All';

  const statusParam = useMemo((): string => {
    // Completed/Active lists are derived from installment progress client-side (not is_closed).
    if (statusFilter === 'All' || statusFilter === 'Completed' || statusFilter === 'Active') {
      return '';
    }
    return String(statusFilter).toLowerCase();
  }, [statusFilter]);

  /** Borrower "My borrowings" must send their profile id — same as Postman `borrower_id`. */
  const effectiveBorrowerId = useMemo(() => {
    if (lockedRole === 'Borrower') {
      return currentUserId?.trim() || null;
    }
    return borrowerFilterId === 'All' ? null : borrowerFilterId;
  }, [lockedRole, currentUserId, borrowerFilterId]);

  useEffect(() => {
    hasLoadedAgreementsRef.current = false;
  }, [statusParam, statusFilter, effectiveBorrowerId]);

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      if (!auth.accessToken || !auth.refreshToken) return;
      if (mounted) setLoadingBorrowers(true);
      try {
        const result = await searchBorrowersWithRefresh(
          { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
          { page: 1 },
        );
        if (!mounted) return;
        dispatch(
          setAuthTokens({
            accessToken: result.session.accessToken,
            refreshToken: result.session.refreshToken,
          }),
        );
        const cleaned = result.borrowers
          .map(b => ({ id: b.id, name: b.name || 'Borrower' }))
          .filter(x => x.id)
          .sort((a, b) => a.name.localeCompare(b.name));
        setBorrowerOptions(cleaned);
        setBorrowerOptionsPage(1);
        setBorrowerOptionsHasMore(result.borrowers.length >= AGREEMENTS_BORROWER_PAGE_SIZE);
      } catch (e) {
        if (mounted) {
          setBorrowerOptions([]);
          setBorrowerOptionsPage(1);
          setBorrowerOptionsHasMore(false);
          showErrorToast(e instanceof Error ? e.message : 'Unable to load borrowers');
        }
      } finally {
        if (mounted) setLoadingBorrowers(false);
      }
    };
    void run();
    return () => {
      mounted = false;
    };
  }, [lockedRole, auth.accessToken, auth.refreshToken, dispatch, showErrorToast]);

  const loadMoreBorrowerOptions = useCallback(async () => {
    if (
      !borrowerOptionsHasMore ||
      loadingBorrowers ||
      loadingMoreBorrowerOptions ||
      !auth.accessToken ||
      !auth.refreshToken
    ) {
      return;
    }
    const nextPage = borrowerOptionsPage + 1;
    setLoadingMoreBorrowerOptions(true);
    try {
      const result = await searchBorrowersWithRefresh(
        { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
        { page: nextPage },
      );
      dispatch(
        setAuthTokens({
          accessToken: result.session.accessToken,
          refreshToken: result.session.refreshToken,
        }),
      );
      const cleaned = result.borrowers
        .map(b => ({ id: b.id, name: b.name || 'Borrower' }))
        .filter(x => x.id);
      setBorrowerOptions(prev => mergeAgreementBorrowerOptions(prev, cleaned).sort((a, b) => a.name.localeCompare(b.name)));
      setBorrowerOptionsPage(nextPage);
      setBorrowerOptionsHasMore(result.borrowers.length >= AGREEMENTS_BORROWER_PAGE_SIZE);
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Unable to load more borrowers');
    } finally {
      setLoadingMoreBorrowerOptions(false);
    }
  }, [
    auth.accessToken,
    auth.refreshToken,
    borrowerOptionsHasMore,
    borrowerOptionsPage,
    dispatch,
    loadingBorrowers,
    loadingMoreBorrowerOptions,
    showErrorToast,
  ]);

  function mapApiAgreementRow(r: AgreementsApiRow): Agreement {
    const months = Math.max(1, Number(r.total_installments || 0));
    // Progress first — do not use is_closed for Completed.
    const completed = resolveCompletedInstallments(r, months, 'Active');
    const status: AgreementStatus =
      completed >= months || r.status === 'inactive'
        ? 'Completed'
        : r.status === 'overdue'
          ? 'Overdue'
          : r.status === 'active'
            ? 'Active'
            : 'Active';
    const lenderName = r.lender_name?.trim() || (lockedRole === 'Borrower' ? 'Lender' : 'You');
    const title =
      lockedRole === 'Borrower'
        ? r.loan_title?.trim() || 'Loan'
        : `${r.borrower_name} - ${r.loan_title}`;
    console.log('[AgreementsList] progress fields', {
      loan_id: r.loan_id,
      loan_title: r.loan_title,
      status: r.status,
      total_installments: r.total_installments,
      completed_installments: r.completed_installments,
      remaining_installments: r.remaining_installments,
      progress: r.progress,
      resolvedCompleted: completed,
      mappedStatus: status,
      barPercent: months > 0 ? Math.round((completed / months) * 100) : 0,
    });
    return {
      id: r.loan_id,
      title,
      model: 'Interest First + Installment Principal',
      status,
      principal: Number(r.principal || 0),
      interestOrProfitPercent: Number(r.interest_rate || 0),
      penaltyPercent: 0,
      timelineMonths: months,
      completedInstallments: completed,
      createdAt: r.created_at,
      dueDate: r.due_date?.trim() || undefined,
      lender: { id: r.lender_id, name: lenderName, phone: '' },
      borrower: { id: r.borrower_id, name: r.borrower_name, phone: '' },
      acceptedByBoth: true,
      payments: [],
      isFlagged: Boolean(r.is_flagged),
    };
  }

  async function loadMoreAgreements() {
    if (!agreementsHasMore || loadingMoreRows || loadingRows || !auth.accessToken || !auth.refreshToken) return;
    const nextPage = agreementsPage + 1;
    setLoadingMoreRows(true);
    try {
      const result = await getAgreementsWithRefresh(
        { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
        {
          status: statusParam,
          borrowerId: effectiveBorrowerId,
          from: AGREEMENTS_DATE_FROM,
          to: AGREEMENTS_DATE_TO,
          page: nextPage,
          limit: AGREEMENTS_PAGE_LIMIT,
        },
      );
      dispatch(setAuthTokens({ accessToken: result.session.accessToken, refreshToken: result.session.refreshToken }));
      let mapped = result.rows.map(mapApiAgreementRow);
      if (statusFilter === 'Active') {
        mapped = mapped.filter(a => !isFullyPaid(a));
      } else if (statusFilter === 'Completed') {
        mapped = mapped.filter(a => isFullyPaid(a));
      }
      setRows(prev => dedupeAgreementsById([...prev, ...mapped]));
      setAgreementsPage(nextPage);
      const pag = result.pagination;
      if (pag?.total != null) setAgreementsTotal(pag.total);
      setAgreementsHasMore(
        pag && pag.total_pages > 0
          ? pag.page < pag.total_pages
          : result.rows.length >= AGREEMENTS_PAGE_LIMIT,
      );
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Unable to load more agreements');
    } finally {
      setLoadingMoreRows(false);
    }
  }

  const reloadAgreementsData = useCallback(async () => {
    const accessToken = auth.accessToken;
    const refreshToken = auth.refreshToken;
    if (!accessToken || !refreshToken) return;
    let session = { accessToken, refreshToken };
    const showLoading = !hasLoadedAgreementsRef.current;
    if (showLoading) setLoadingRows(true);
    try {
      if (lockedRole !== 'Borrower') {
        const br = await searchBorrowersWithRefresh(session, { page: 1 });
        session = br.session;
        dispatch(setAuthTokens(session));
        const cleaned = br.borrowers
          .map(b => ({ id: b.id, name: b.name || 'Borrower' }))
          .filter(x => x.id)
          .sort((a, b) => a.name.localeCompare(b.name));
        setBorrowerOptions(cleaned);
        setBorrowerOptionsPage(1);
        setBorrowerOptionsHasMore(br.borrowers.length >= AGREEMENTS_BORROWER_PAGE_SIZE);
      }

      // Load all loans once (no is_closed). Summary + filters use installment progress.
      const summaryRows: Agreement[] = [];
      let summaryPage = 1;
      let summaryTotalPages = 1;
      while (summaryPage <= summaryTotalPages && summaryPage <= 50) {
        const allAgr = await getAgreementsWithRefresh(session, {
          status: '',
          borrowerId: effectiveBorrowerId,
          from: AGREEMENTS_DATE_FROM,
          to: AGREEMENTS_DATE_TO,
          page: summaryPage,
          limit: AGREEMENTS_PAGE_LIMIT,
        });
        session = {
          accessToken: allAgr.session.accessToken,
          refreshToken: allAgr.session.refreshToken,
        };
        summaryRows.push(...allAgr.rows.map(mapApiAgreementRow));
        const sp = allAgr.pagination;
        summaryTotalPages =
          sp && sp.total_pages > 0
            ? sp.total_pages
            : allAgr.rows.length < AGREEMENTS_PAGE_LIMIT
              ? summaryPage
              : summaryPage + 1;
        if (!sp && allAgr.rows.length < AGREEMENTS_PAGE_LIMIT) break;
        summaryPage += 1;
      }
      dispatch(setAuthTokens(session));
      const allMapped = dedupeAgreementsById(summaryRows);
      setSummary(summarizeAgreements(allMapped));

      let listRows = allMapped;
      if (statusFilter === 'Completed') {
        listRows = allMapped.filter(isFullyPaid);
      } else if (statusFilter === 'Active') {
        listRows = allMapped.filter(a => !isFullyPaid(a) && a.status !== 'Disputed');
      } else if (statusFilter === 'Overdue') {
        listRows = allMapped.filter(a => a.status === 'Overdue');
      } else if (statusFilter === 'Disputed') {
        listRows = allMapped.filter(a => a.status === 'Disputed');
      }
      setRows(listRows);
      setAgreementsPage(1);
      setAgreementsTotal(listRows.length);
      setAgreementsHasMore(false);

      hasLoadedAgreementsRef.current = true;
    } catch (e) {
      setRows([]);
      setAgreementsPage(1);
      setAgreementsTotal(0);
      setAgreementsHasMore(false);
      setSummary({ total: 0, fullyPaid: 0, active: 0 });
      showErrorToast(e instanceof Error ? e.message : 'Unable to refresh agreements');
    } finally {
      if (showLoading) setLoadingRows(false);
    }
  }, [
    lockedRole,
    auth.accessToken,
    auth.refreshToken,
    dispatch,
    effectiveBorrowerId,
    statusFilter,
    showErrorToast,
  ]);

  const { refreshing, onRefresh } = usePullToRefresh(reloadAgreementsData);

  // Refresh when returning from detail (e.g. after verifying a payment) so the bar updates.
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      void (async () => {
        await reloadAgreementsData();
        if (cancelled) return;
      })();
      return () => {
        cancelled = true;
      };
    }, [reloadAgreementsData]),
  );

  const confirmLoanFlagToggle = async () => {
    if (!flagModalAgreement || !auth.accessToken || !auth.refreshToken || flagToggleBusy) return;
    setFlagToggleBusy(true);
    try {
      const result = await toggleLoanFlagWithRefresh(
        { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
        flagModalAgreement.id,
        flagModalAgreement.isFlagged ?? false,
      );
      dispatch(setAuthTokens({ accessToken: result.session.accessToken, refreshToken: result.session.refreshToken }));
      setRows(prev =>
        prev.map(a => (a.id === flagModalAgreement.id ? { ...a, isFlagged: result.isFlagged } : a)),
      );
      setFlagModalAgreement(null);
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Could not update loan flag');
    } finally {
      setFlagToggleBusy(false);
    }
  };

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <RefreshableScrollView
        style={sharedStyles.screen}
        contentContainerStyle={sharedStyles.listContent}
        scrollEventThrottle={16}
        onScroll={e => {
          if (isScrollNearBottom(e)) void loadMoreAgreements();
        }}
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
      >
        <View style={styles.filterSection}>
          <View style={styles.filterSectionHeader}>
            <View>
              <Text style={styles.filterSectionTitle}>Filters</Text>
              <Text style={styles.filterSectionHint}>Narrow your agreement list</Text>
            </View>
          </View>
          <View style={styles.filterTilesRow}>
            {lockedRole !== 'Borrower' ? (
              <FilterTile
                icon="people-outline"
                label="Borrower"
                value={loadingBorrowers ? 'Loading…' : selectedBorrowerSub}
                active={borrowerFilterActive}
                onPress={() => setPicker('borrower')}
                colors={colors}
                styles={styles}
              />
            ) : null}
            <FilterTile
              icon="pulse-outline"
              label="Status"
              value={statusDisplay}
              active={statusFilterActive}
              onPress={() => setPicker('status')}
              colors={colors}
              styles={styles}
            />
          </View>
        </View>

        <View style={styles.listSummaryHeader}>
          <View style={styles.listSummaryTitleRow}>
            <Text style={styles.listSummaryTitle}>Summary</Text>
            <Text style={styles.listSummaryTotal}>{summary.total}</Text>
          </View>
          <Text style={styles.listSummaryHint}>
            All loans · Fully paid {summary.fullyPaid} + Active {summary.active} = {summary.total}
          </Text>
          <View style={styles.listSummaryStats}>
            <View style={styles.listSummaryStat}>
              <Text style={[styles.listSummaryStatNum, styles.listSummaryStatNumAccent]}>
                {summary.fullyPaid}
              </Text>
              <Text style={styles.listSummaryStatLabel}>Fully paid</Text>
            </View>
            <View style={styles.listSummaryStat}>
              <Text style={[styles.listSummaryStatNum, styles.listSummaryStatNumMuted]}>
                {summary.active}
              </Text>
              <Text style={styles.listSummaryStatLabel}>Active</Text>
            </View>
          </View>
        </View>

        <Modal visible={picker !== null} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setPicker(null)} />
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderIcon}>
                  <Ionicons
                    name={picker === 'borrower' ? 'people' : 'pulse'}
                    size={18}
                    color={colors.primary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>
                    {picker === 'borrower' ? 'Borrower' : 'Status'}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    {picker === 'borrower'
                      ? 'Show agreements for one person or everyone'
                      : 'Filter by agreement state'}
                  </Text>
                </View>
              </View>
              {picker === 'borrower' ? (
                <FlatList
                  style={styles.modalScroll}
                  data={partyOptions}
                  keyExtractor={p => p.id}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  onEndReachedThreshold={0.4}
                  onEndReached={() => void loadMoreBorrowerOptions()}
                  ListHeaderComponent={
                    <Pressable
                      style={[
                        styles.modalRow,
                        borrowerFilterId === 'All' && styles.modalRowSelected,
                      ]}
                      onPress={() => {
                        setBorrowerFilterId('All');
                        setPicker(null);
                      }}
                    >
                      <Text
                        style={[
                          styles.modalRowText,
                          borrowerFilterId === 'All' && styles.modalRowTextSelected,
                        ]}
                      >
                        Everyone
                      </Text>
                      {borrowerFilterId === 'All' ? (
                        <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                      ) : null}
                    </Pressable>
                  }
                  ListFooterComponent={
                    loadingMoreBorrowerOptions ? (
                      <View style={{ paddingVertical: 14 }}>
                        <ActivityIndicator color={colors.primary} />
                      </View>
                    ) : null
                  }
                  renderItem={({ item: p }) => {
                    const sel = borrowerFilterId === p.id;
                    return (
                      <Pressable
                        style={[styles.modalRow, sel && styles.modalRowSelected]}
                        onPress={() => {
                          setBorrowerFilterId(p.id);
                          setPicker(null);
                        }}
                      >
                        <Text
                          style={[styles.modalRowText, sel && styles.modalRowTextSelected]}
                          numberOfLines={1}
                        >
                          {p.name}
                        </Text>
                        {sel ? <Ionicons name="checkmark-circle" size={18} color={colors.primary} /> : null}
                      </Pressable>
                    );
                  }}
                />
              ) : (
                <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
                  {statuses.map(opt => {
                    const sel = statusFilter === opt;
                    const label = opt === 'All' ? 'All statuses' : opt;
                    return (
                      <Pressable
                        key={String(opt)}
                        style={[styles.modalRow, sel && styles.modalRowSelected]}
                        onPress={() => {
                          setStatusFilter(opt);
                          setPicker(null);
                        }}
                      >
                        <Text style={[styles.modalRowText, sel && styles.modalRowTextSelected]}>
                          {label}
                        </Text>
                        {sel ? (
                          <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                        ) : null}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>

        {loadingRows ? <Text style={styles.loadingText}>Loading agreements…</Text> : null}
        {rows.map(agreement => (
          <LoanAgreementCard
            key={agreement.id}
            agreement={agreement}
            variant={lockedRole === 'Borrower' ? 'borrower' : 'lender'}
            onViewDetails={() => navigation.navigate('AgreementDetail', { agreementId: agreement.id })}
            onTransact={() => {
              if (lockedRole === 'Borrower') {
                navigation.getParent()?.navigate('BorrowerPay');
              } else {
                navigation.navigate('AgreementDetail', { agreementId: agreement.id });
              }
            }}
            onLoanFlagPress={lockedRole === 'Borrower' ? undefined : () => setFlagModalAgreement(agreement)}
          />
        ))}
        {loadingMoreRows ? (
          <View style={styles.agreementsFooterLoad}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : null}
      </RefreshableScrollView>

      <Modal
        visible={flagModalAgreement != null}
        transparent
        animationType="fade"
        onRequestClose={() => !flagToggleBusy && setFlagModalAgreement(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => !flagToggleBusy && setFlagModalAgreement(null)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderIcon}>
                <Ionicons name="flag-outline" size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {flagModalAgreement?.isFlagged ? 'Remove loan flag?' : 'Flag this loan?'}
                </Text>
                <Text style={styles.modalSubtitle}>
                  {flagModalAgreement?.isFlagged
                    ? 'Stop highlighting this agreement in your list.'
                    : 'Highlight this agreement for follow-up. You can remove the flag anytime.'}
                </Text>
              </View>
            </View>
            <Text style={styles.flagConfirmBody}>
              Loan:{' '}
              <Text style={{ fontWeight: '800', color: colors.text }}>
                {flagModalAgreement?.title ?? '—'}
              </Text>
            </Text>
            <View style={styles.flagConfirmActions}>
              <Pressable
                onPress={() => setFlagModalAgreement(null)}
                disabled={flagToggleBusy}
                style={({ pressed }) => [styles.flagConfirmBtnSecondary, pressed && { opacity: 0.9 }]}
              >
                <Text style={styles.flagConfirmBtnSecondaryText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => void confirmLoanFlagToggle()}
                disabled={flagToggleBusy}
                style={({ pressed }) => [styles.flagConfirmBtnPrimary, pressed && { opacity: 0.92 }]}
              >
                {flagToggleBusy ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.flagConfirmBtnPrimaryText}>
                    {flagModalAgreement?.isFlagged ? 'Remove flag' : 'Flag loan'}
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


