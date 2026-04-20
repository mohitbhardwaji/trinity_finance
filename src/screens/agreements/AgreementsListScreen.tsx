import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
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
  calendarBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(59,111,182,0.15)',
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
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
    // Calendar content can be tall (6-week grid + presets footer), so allow more room.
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
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  presetChipOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  presetChipText: { fontSize: 12, fontWeight: '700', color: colors.mutedText },
  presetChipTextOn: { color: colors.primary },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  dateRowLabel: { fontSize: 12, fontWeight: '700', color: colors.mutedText },
  dateRowValue: { fontSize: 13, fontWeight: '800', color: colors.text },
  applyBtn: {
    marginTop: 8,
    backgroundColor: colors.text,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  applyBtnText: { color: colors.white, fontSize: 14, fontWeight: '800' },
  loadingText: { textAlign: 'center', color: colors.mutedText, marginTop: 14, marginBottom: 6, fontSize: 13 },
  agreementsFooterLoad: { paddingVertical: 18, alignItems: 'center' },
  calWrap: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 12 },
  calHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  calMonth: { fontSize: 26, fontWeight: '900', color: colors.text, letterSpacing: -0.6 },
  calNav: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  calNavBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  calWeekHead: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 6, marginBottom: 6 },
  calWeekTxt: { width: 40, textAlign: 'center', fontSize: 14, color: colors.mutedText, fontWeight: '600' },
  calGrid: { gap: 2, marginBottom: 10 },
  calWeekRow: { flexDirection: 'row', justifyContent: 'space-between' },
  calCell: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  calCellInner: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  calDayTxt: { fontSize: 18, fontWeight: '700' },
  calRangeBg: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(61,90,254,0.12)',
    borderRadius: 20,
  },
  calSelectedDot: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
  },
  calFooter: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  presetBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  presetBtnOn: { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder },
  presetBtnText: { fontSize: 12, fontWeight: '900', color: colors.mutedText, letterSpacing: 0.4 },
  presetBtnTextOn: { color: colors.primary },
  applyCta: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: colors.primary,
    minWidth: 92,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyCtaText: { color: colors.white, fontSize: 13, fontWeight: '900', letterSpacing: 0.6 },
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
  const [statusFilter, setStatusFilter] = useState<AgreementStatus | 'All'>('All');
  const [picker, setPicker] = useState<null | 'borrower' | 'status' | 'date'>(null);
  const [borrowerOptions, setBorrowerOptions] = useState<Array<{ id: string; name: string }>>([]);
  const [loadingBorrowers, setLoadingBorrowers] = useState(false);
  const [borrowerOptionsPage, setBorrowerOptionsPage] = useState(1);
  const [borrowerOptionsHasMore, setBorrowerOptionsHasMore] = useState(false);
  const [loadingMoreBorrowerOptions, setLoadingMoreBorrowerOptions] = useState(false);
  const [rows, setRows] = useState<Agreement[]>([]);
  const [loadingRows, setLoadingRows] = useState(false);
  const [agreementsPage, setAgreementsPage] = useState(1);
  const [agreementsHasMore, setAgreementsHasMore] = useState(false);
  const [loadingMoreRows, setLoadingMoreRows] = useState(false);
  const [flagModalAgreement, setFlagModalAgreement] = useState<Agreement | null>(null);
  const [flagToggleBusy, setFlagToggleBusy] = useState(false);

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const monthStart = useMemo(() => {
    const d = new Date();
    d.setDate(1);
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const [fromDate, setFromDate] = useState<Date>(monthStart);
  const [toDate, setToDate] = useState<Date>(today);
  const [datePreset, setDatePreset] = useState<'today' | '7d' | 'month' | 'custom'>('month');
  const [calMonth, setCalMonth] = useState<Date>(today);
  const [draftFrom, setDraftFrom] = useState<Date>(monthStart);
  const [draftTo, setDraftTo] = useState<Date>(today);
  const [draftPreset, setDraftPreset] = useState<'today' | '7d' | 'month' | 'custom'>('month');
  const [draftPhase, setDraftPhase] = useState<'start' | 'end'>('end');

  const partyOptions = borrowerOptions;

  const selectedBorrowerSub =
    borrowerFilterId === 'All'
      ? 'Everyone'
      : partyOptions.find(p => p.id === borrowerFilterId)?.name ?? 'Selected';

  const statusDisplay =
    statusFilter === 'All' ? 'All statuses' : statusFilter;

  function ymd(d: Date): string {
    const x = new Date(d.getTime());
    const y = x.getFullYear();
    const m = String(x.getMonth() + 1).padStart(2, '0');
    const day = String(x.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  const dateDisplay = useMemo(() => {
    if (datePreset === 'today') return 'Today';
    if (datePreset === '7d') return 'Last 7 days';
    if (datePreset === 'month') return 'This month';
    return `${ymd(fromDate)} → ${ymd(toDate)}`;
  }, [datePreset, fromDate, toDate]);

  const statuses: (AgreementStatus | 'All')[] = ['All', 'Active', 'Completed', 'Overdue', 'Disputed'];

  const borrowerFilterActive = borrowerFilterId !== 'All';
  const statusFilterActive = statusFilter !== 'All';

  const statusParam = useMemo((): string => {
    if (statusFilter === 'All') return '';
    if (statusFilter === 'Completed') return 'inactive';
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

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      if (!auth.accessToken || !auth.refreshToken) return;
      if (mounted) setLoadingRows(true);
      try {
        const result = await getAgreementsWithRefresh(
          { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
          {
            status: statusParam,
            borrowerId: effectiveBorrowerId,
            from: fromDate,
            to: toDate,
            page: 1,
            limit: AGREEMENTS_PAGE_LIMIT,
          },
        );
        if (!mounted) return;
        dispatch(setAuthTokens({ accessToken: result.session.accessToken, refreshToken: result.session.refreshToken }));
        const mapped = dedupeAgreementsById(result.rows.map(mapApiAgreementRow));
        setRows(mapped);
        setAgreementsPage(1);
        const pag = result.pagination;
        setAgreementsHasMore(
          pag && pag.total_pages > 0
            ? pag.page < pag.total_pages
            : result.rows.length >= AGREEMENTS_PAGE_LIMIT,
        );
      } catch (e) {
        if (mounted) {
          setRows([]);
          setAgreementsPage(1);
          setAgreementsHasMore(false);
          showErrorToast(e instanceof Error ? e.message : 'Unable to load agreements');
        }
      } finally {
        if (mounted) setLoadingRows(false);
      }
    };
    void run();
    return () => {
      mounted = false;
    };
  }, [
    auth.accessToken,
    auth.refreshToken,
    dispatch,
    effectiveBorrowerId,
    fromDate,
    showErrorToast,
    statusParam,
    toDate,
  ]);

  function startOfDay(d: Date): Date {
    const x = new Date(d.getTime());
    x.setHours(0, 0, 0, 0);
    return x;
  }

  function isSameDay(a: Date, b: Date): boolean {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  function isBetween(d: Date, a: Date, b: Date): boolean {
    const t = d.getTime();
    const lo = Math.min(a.getTime(), b.getTime());
    const hi = Math.max(a.getTime(), b.getTime());
    return t >= lo && t <= hi;
  }

  function monthLabel(d: Date): string {
    const months = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ] as const;
    return `${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  function buildMonthGrid(anchor: Date): Array<Array<{ date: Date; inMonth: boolean }>> {
    const y = anchor.getFullYear();
    const m = anchor.getMonth();
    const first = new Date(y, m, 1);
    const start = new Date(first);
    start.setDate(first.getDate() - first.getDay()); // Sunday start
    const weeks: Array<Array<{ date: Date; inMonth: boolean }>> = [];
    let cur = start;
    for (let w = 0; w < 6; w++) {
      const row: Array<{ date: Date; inMonth: boolean }> = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(cur);
        row.push({ date: d, inMonth: d.getMonth() === m });
        cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() + 1);
      }
      weeks.push(row);
    }
    return weeks;
  }

  const openCalendar = () => {
    setDraftFrom(fromDate);
    setDraftTo(toDate);
    setDraftPreset(datePreset);
    setDraftPhase('end');
    setCalMonth(toDate);
    setPicker('date');
  };

  function mapApiAgreementRow(r: AgreementsApiRow): Agreement {
    const status: AgreementStatus =
      r.is_closed || r.status === 'inactive'
        ? 'Completed'
        : r.status === 'active'
          ? 'Active'
          : r.status === 'overdue'
            ? 'Overdue'
            : 'Active';
    const months = Math.max(1, Number(r.total_installments || 0));
    const lenderName = r.lender_name?.trim() || (lockedRole === 'Borrower' ? 'Lender' : 'You');
    const title =
      lockedRole === 'Borrower'
        ? r.loan_title?.trim() || 'Loan'
        : `${r.borrower_name} - ${r.loan_title}`;
    return {
      id: r.loan_id,
      title,
      model: 'Interest First + Installment Principal',
      status,
      principal: Number(r.principal || 0),
      interestOrProfitPercent: Number(r.interest_rate || 0),
      penaltyPercent: 0,
      timelineMonths: months,
      createdAt: r.created_at,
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
          from: fromDate,
          to: toDate,
          page: nextPage,
          limit: AGREEMENTS_PAGE_LIMIT,
        },
      );
      dispatch(setAuthTokens({ accessToken: result.session.accessToken, refreshToken: result.session.refreshToken }));
      const mapped = result.rows.map(mapApiAgreementRow);
      setRows(prev => dedupeAgreementsById([...prev, ...mapped]));
      setAgreementsPage(nextPage);
      const pag = result.pagination;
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
      const agr = await getAgreementsWithRefresh(session, {
        status: statusParam,
        borrowerId: effectiveBorrowerId,
        from: fromDate,
        to: toDate,
        page: 1,
        limit: AGREEMENTS_PAGE_LIMIT,
      });
      dispatch(setAuthTokens({ accessToken: agr.session.accessToken, refreshToken: agr.session.refreshToken }));
      setRows(dedupeAgreementsById(agr.rows.map(mapApiAgreementRow)));
      setAgreementsPage(1);
      const pag = agr.pagination;
      setAgreementsHasMore(
        pag && pag.total_pages > 0
          ? pag.page < pag.total_pages
          : agr.rows.length >= AGREEMENTS_PAGE_LIMIT,
      );
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Unable to refresh agreements');
    }
  }, [
    lockedRole,
    auth.accessToken,
    auth.refreshToken,
    dispatch,
    effectiveBorrowerId,
    fromDate,
    toDate,
    statusParam,
    showErrorToast,
  ]);

  const { refreshing, onRefresh } = usePullToRefresh(reloadAgreementsData);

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
            <Pressable
              onPress={openCalendar}
              style={({ pressed }) => [styles.calendarBtn, pressed && { opacity: 0.9 }]}
              accessibilityRole="button"
              accessibilityLabel="Select date range"
            >
              <Ionicons name="calendar-outline" size={18} color={colors.primary} />
            </Pressable>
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

        <Modal visible={picker !== null} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setPicker(null)} />
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderIcon}>
                  <Ionicons
                    name={picker === 'borrower' ? 'people' : picker === 'status' ? 'pulse' : 'calendar'}
                    size={18}
                    color={colors.primary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>
                    {picker === 'borrower' ? 'Borrower' : picker === 'status' ? 'Status' : 'Date range'}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    {picker === 'borrower'
                      ? 'Show agreements for one person or everyone'
                      : picker === 'status'
                        ? 'Filter by agreement state'
                        : 'Pick a window for fetching agreements'}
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
                {picker === 'status' &&
                  statuses.map(opt => {
                    const sel = statusFilter === opt;
                    const label =
                      opt === 'All' ? 'All statuses' : opt;
                    return (
                      <Pressable
                        key={String(opt)}
                        style={[styles.modalRow, sel && styles.modalRowSelected]}
                        onPress={() => {
                          setStatusFilter(opt);
                          setPicker(null);
                        }}
                      >
                        <Text
                          style={[styles.modalRowText, sel && styles.modalRowTextSelected]}
                        >
                          {label}
                        </Text>
                        {sel ? (
                          <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                        ) : null}
                      </Pressable>
                    );
                  })}
                {picker === 'date' && (
                  <View style={styles.calWrap}>
                    <View style={styles.calHeader}>
                      <Text style={styles.calMonth}>{monthLabel(calMonth)}</Text>
                      <View style={styles.calNav}>
                        <Pressable
                          hitSlop={10}
                          onPress={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))}
                          style={styles.calNavBtn}
                          accessibilityRole="button"
                          accessibilityLabel="Previous month"
                        >
                          <Ionicons name="chevron-back" size={22} color={colors.primary} />
                        </Pressable>
                        <Pressable
                          hitSlop={10}
                          onPress={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))}
                          style={styles.calNavBtn}
                          accessibilityRole="button"
                          accessibilityLabel="Next month"
                        >
                          <Ionicons name="chevron-forward" size={22} color={colors.primary} />
                        </Pressable>
                      </View>
                    </View>

                    <View style={styles.calWeekHead}>
                      {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(w => (
                        <Text key={w} style={styles.calWeekTxt}>
                          {w}
                        </Text>
                      ))}
                    </View>

                    <View style={styles.calGrid}>
                      {buildMonthGrid(calMonth).map((week, wi) => (
                        <View key={`w-${wi}`} style={styles.calWeekRow}>
                          {week.map(({ date, inMonth }, di) => {
                            const d = startOfDay(date);
                            const from = startOfDay(draftFrom);
                            const to = startOfDay(draftTo);
                            const inRange = draftPreset === 'custom' ? isBetween(d, from, to) : isBetween(d, from, to);
                            const isStart = isSameDay(d, from);
                            const isEnd = isSameDay(d, to);
                            const isSingle = isStart && isEnd;
                            const dayColor = !inMonth ? 'rgba(17,24,39,0.35)' : colors.text;

                            return (
                              <Pressable
                                key={`d-${wi}-${di}`}
                                onPress={() => {
                                  const picked = d;
                                  setDraftPreset('custom');
                                  if (draftPhase === 'start') {
                                    setDraftFrom(picked);
                                    if (picked > draftTo) setDraftTo(picked);
                                    setDraftPhase('end');
                                  } else {
                                    if (picked < draftFrom) {
                                      setDraftFrom(picked);
                                      setDraftTo(draftFrom);
                                      setDraftPhase('end');
                                    } else {
                                      setDraftTo(picked);
                                      setDraftPhase('start');
                                    }
                                  }
                                }}
                                style={({ pressed }) => [
                                  styles.calCell,
                                  pressed && { opacity: 0.9 },
                                ]}
                                accessibilityRole="button"
                                accessibilityLabel={`Select ${ymd(d)}`}
                              >
                                <View style={styles.calCellInner}>
                                  {inRange && !isSingle ? <View style={styles.calRangeBg} pointerEvents="none" /> : null}
                                  {(isStart || isEnd) ? (
                                    <View style={styles.calSelectedDot} pointerEvents="none" />
                                  ) : null}
                                  <Text
                                    style={[
                                      styles.calDayTxt,
                                      { color: (isStart || isEnd) ? colors.white : dayColor },
                                    ]}
                                  >
                                    {d.getDate()}
                                  </Text>
                                </View>
                              </Pressable>
                            );
                          })}
                        </View>
                      ))}
                    </View>

                    <View style={styles.calFooter}>
                      <View style={styles.presetRow}>
                        {(
                          [
                            { key: 'today', label: 'TODAY' },
                            { key: 'month', label: 'MTD' },
                            { key: '7d', label: '7 DAYS' },
                          ] as const
                        ).map(p => {
                          const on = draftPreset === p.key;
                          return (
                            <Pressable
                              key={p.key}
                              onPress={() => {
                                const now = startOfDay(new Date());
                                if (p.key === 'today') {
                                  setDraftFrom(now);
                                  setDraftTo(now);
                                } else if (p.key === '7d') {
                                  const from = new Date(now);
                                  from.setDate(from.getDate() - 6);
                                  setDraftFrom(from);
                                  setDraftTo(now);
                                } else if (p.key === 'month') {
                                  const from = new Date(now);
                                  from.setDate(1);
                                  setDraftFrom(from);
                                  setDraftTo(now);
                                }
                                setDraftPreset(p.key);
                                setDraftPhase('end');
                                setCalMonth(now);
                              }}
                              style={[styles.presetBtn, on && styles.presetBtnOn]}
                            >
                              <Text style={[styles.presetBtnText, on && styles.presetBtnTextOn]}>{p.label}</Text>
                            </Pressable>
                          );
                        })}
                      </View>
                      <Pressable
                        style={styles.applyCta}
                        onPress={() => {
                          const from = startOfDay(draftFrom);
                          const to = startOfDay(draftTo);
                          setFromDate(from <= to ? from : to);
                          setToDate(from <= to ? to : from);
                          setDatePreset(draftPreset);
                          setPicker(null);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Apply date range"
                      >
                        <Text style={styles.applyCtaText}>APPLY</Text>
                      </Pressable>
                    </View>
                  </View>
                )}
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


