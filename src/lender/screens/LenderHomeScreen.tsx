import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppColors } from '../../theme/colors';
import { useTheme } from '../../theme';
import {
  ActivityIndicator,
  Dimensions,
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
import { UpcomingPaymentRow } from '../components/home/UpcomingPaymentRow';
import { ReceivedPaymentRow } from '../components/home/ReceivedPaymentRow';
import type { LenderHomeStackParamList } from '../navigation/types';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { applyPenaltySweep, setAuthTokens } from '../../store/agreementsSlice';
import { formatCompactInr, formatInr, formatInrLakhCrore, initials } from '../../utils/currency';
import { EarningsVsPaymentsChart } from '../../components/dashboard/EarningsVsPaymentsChart';
import type { AgreementModel } from '../../types';
import {
  buildCollectionsTrend,
  type ChartPeriod,
} from '../utils/collectionsTrendBuckets';
import {
  buildReceivedPaymentRows,
  lenderAgreementsForCurrentUser,
  mapPaymentHistoryApiRow,
  mapUpcomingPaymentApiRow,
  type UpcomingPayRow,
} from '../utils/lenderHomeLists';
import {
  getLenderDashboardWithRefresh,
  getPaymentsHistoryWithRefresh,
  getUpcomingPaymentsWithRefresh,
} from '../../auth/api';
import { useErrorToast } from '../../components/ErrorToastProvider';
import { SkeletonBlock } from '../../components/SkeletonBlock';
import { buildAppRefreshControl } from '../../components/AppRefreshControl';
import { RefreshableScrollView } from '../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';

const BASE_LENDER_CURVE = [52, 78, 108, 186, 124, 86];

const AVATAR_RING = ['#7C3AED', '#0D9488', '#3D5AFE', '#0EA5E9', '#059669', '#C026D3'] as const;

const { width: SCREEN_W } = Dimensions.get('window');
const RECENT_CARD_W = Math.min(420, Math.round((SCREEN_W - 40) * 0.88));
const RECENT_CARD_GAP = 12;
const SAMPLE_RECEIVED_PAYMENTS = [
  {
    agreementId: 'sample-agreement-1',
    agreementTitle: 'Demo Loan A',
    borrowerName: 'Rohan',
    paymentId: 'sample-payment-1',
    dueDate: '2026-04-10',
    amount: 12500,
  },
  {
    agreementId: 'sample-agreement-2',
    agreementTitle: 'Demo Loan B',
    borrowerName: 'Sneha',
    paymentId: 'sample-payment-2',
    dueDate: '2026-04-08',
    amount: 8700,
  },
] as const;

function RecentFocusCard({
  title,
  subtitle,
  pendingTotal,
  themeIndex,
  onPress,
  colors,
  styles,
}: {
  title: string;
  subtitle: string;
  pendingTotal: number;
  themeIndex: number;
  onPress: () => void;
  colors: AppColors;
  styles: ReturnType<typeof makeLenderHomeStyles>;
}) {
  const themes = [
    {
      bg: colors.cardBlue,
      border: 'rgba(61, 90, 254, 0.14)',
      artBg: 'rgba(61, 90, 254, 0.10)',
      icon: 'business',
      iconColor: 'rgba(61, 90, 254, 0.24)',
      pillBg: 'rgba(17, 24, 39, 0.88)',
      pillText: colors.white,
    },
    {
      bg: colors.cardPista,
      border: 'rgba(13, 148, 136, 0.14)',
      artBg: 'rgba(13, 148, 136, 0.10)',
      icon: 'cash',
      iconColor: 'rgba(13, 148, 136, 0.22)',
      pillBg: 'rgba(6, 78, 59, 0.92)',
      pillText: colors.white,
    },
    {
      bg: colors.purpleSoft,
      border: 'rgba(124, 58, 237, 0.14)',
      artBg: 'rgba(124, 58, 237, 0.10)',
      icon: 'sparkles',
      iconColor: 'rgba(124, 58, 237, 0.22)',
      pillBg: 'rgba(17, 24, 39, 0.88)',
      pillText: colors.white,
    },
    {
      bg: colors.warningSoft,
      border: 'rgba(180, 83, 9, 0.18)',
      artBg: 'rgba(180, 83, 9, 0.10)',
      icon: 'time',
      iconColor: 'rgba(180, 83, 9, 0.22)',
      pillBg: 'rgba(17, 24, 39, 0.88)',
      pillText: colors.white,
    },
    {
      bg: colors.cardRose,
      border: 'rgba(239, 68, 68, 0.16)',
      artBg: 'rgba(239, 68, 68, 0.08)',
      icon: 'alert-circle',
      iconColor: 'rgba(239, 68, 68, 0.22)',
      pillBg: 'rgba(17, 24, 39, 0.88)',
      pillText: colors.white,
    },
  ] as const;

  const t = themes[themeIndex % themes.length];

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.recentCard,
        { width: RECENT_CARD_W, backgroundColor: t.bg, borderColor: t.border },
        pressed && { opacity: 0.96 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Open agreement ${title}`}
    >
      <View style={styles.recentLeft}>
        <Text style={styles.recentPrimary} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.recentSecondary} numberOfLines={1}>
          {subtitle}
        </Text>
        <Text style={styles.recentMeta}>Pending instalments</Text>
        <Text style={styles.recentAmount}>{formatCompactInr(pendingTotal)}</Text>
        <View style={[styles.recentBtn, { backgroundColor: t.pillBg }]}>
          <Text style={[styles.recentBtnText, { color: t.pillText }]}>Details</Text>
        </View>
      </View>
      <View style={styles.recentRight}>
        <View style={[styles.recentArtBg, { backgroundColor: t.artBg }]} />
        <View style={styles.recentArtIcon}>
          <Ionicons name={t.icon} size={56} color={t.iconColor} />
        </View>
        <View style={styles.recentArtShine} />
      </View>
    </Pressable>
  );
}

function SectionHeader({
  title,
  onSeeAll,
  styles,
}: {
  title: string;
  onSeeAll?: () => void;
  styles: ReturnType<typeof makeLenderHomeStyles>;
}) {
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
  styles,
}: {
  label: string;
  value: string;
  iconBg: string;
  leftTone: string;
  rightTone: string;
  styles: ReturnType<typeof makeLenderHomeStyles>;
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

function StatHeroCard({
  title,
  value,
  variant,
  styles,
}: {
  title: string;
  value: string;
  variant: 'purple' | 'teal';
  styles: ReturnType<typeof makeLenderHomeStyles>;
}) {
  const bg = variant === 'purple' ? '#4C1D95' : '#064E3B';
  const bg2 = variant === 'purple' ? '#6D28D9' : '#0F766E';
  const accent = variant === 'purple' ? '#F472B6' : '#2DD4BF';
  return (
    <View style={[styles.heroStatCard, { backgroundColor: bg }]}>
      <View style={[StyleSheet.absoluteFill, styles.heroStatOverlay, { backgroundColor: bg2 }]} pointerEvents="none" />
      <View style={[styles.heroBlob, styles.heroBlob1, { backgroundColor: 'rgba(255,255,255,0.10)' }]} pointerEvents="none" />
      <View style={[styles.heroBlob, styles.heroBlob2, { backgroundColor: 'rgba(255,255,255,0.08)' }]} pointerEvents="none" />
      <View style={[styles.heroBlob, styles.heroBlob3, { backgroundColor: 'rgba(255,255,255,0.06)' }]} pointerEvents="none" />
      <View style={[styles.heroBlob, styles.heroBlobAccent, { backgroundColor: accent }]} pointerEvents="none" />

      <View style={styles.heroStatContent}>
        <Text style={styles.heroStatTitle} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.heroStatValue} numberOfLines={1}>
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

function makeLenderHomeStyles(colors: AppColors) {
  return StyleSheet.create({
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
    heroStatsStack: { gap: 12, marginTop: 6 },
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
    heroStatCard: {
      borderRadius: 22,
      minHeight: 112,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.12)',
      shadowColor: colors.cardShadow,
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.12,
      shadowRadius: 22,
      elevation: 6,
    },
    heroStatOverlay: {
      opacity: 0.6,
    },
    heroStatContent: {
      paddingHorizontal: 18,
      paddingVertical: 18,
      gap: 10,
    },
    heroStatTitle: { fontSize: 14, fontWeight: '600', color: 'rgba(255,255,255,0.82)' },
    heroStatValue: { fontSize: 30, fontWeight: '900', color: colors.white, letterSpacing: -0.6 },
    heroBlob: {
      position: 'absolute',
      borderRadius: 999,
    },
    heroBlob1: { width: 160, height: 160, right: -50, top: -60 },
    heroBlob2: { width: 140, height: 140, right: 40, top: -80 },
    heroBlob3: { width: 190, height: 190, left: -70, bottom: -90 },
    heroBlobAccent: { width: 64, height: 64, right: -12, top: 22, opacity: 0.95 },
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
    borrowerNameSkeleton: { marginTop: 8, width: 46, height: 10, borderRadius: 8 },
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
    recentRow: {
      flexDirection: 'row',
      gap: RECENT_CARD_GAP,
      paddingVertical: 4,
      paddingRight: 6,
    },
    recentCard: {
      flexDirection: 'row',
      borderRadius: 22,
      overflow: 'hidden',
      minHeight: 148,
      borderWidth: 1,
    },
    recentLeft: {
      flex: 1,
      padding: 16,
      justifyContent: 'center',
      gap: 4,
      minWidth: 0,
    },
    recentPrimary: { fontSize: 13, fontWeight: '800', color: colors.text },
    recentSecondary: { fontSize: 12, color: colors.mutedText, fontWeight: '500' },
    recentMeta: {
      marginTop: 8,
      fontSize: 11,
      fontWeight: '700',
      color: colors.mutedText,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    recentAmount: {
      marginTop: 4,
      fontSize: 24,
      fontWeight: '900',
      color: colors.text,
      letterSpacing: -0.6,
    },
    recentBtn: {
      alignSelf: 'flex-start',
      marginTop: 12,
      paddingHorizontal: 18,
      paddingVertical: 8,
      borderRadius: 999,
    },
    recentBtnText: { fontSize: 13, fontWeight: '700' },
    recentRight: {
      width: '38%',
      maxWidth: 140,
      position: 'relative',
      overflow: 'hidden',
    },
    recentArtBg: {
      ...StyleSheet.absoluteFill,
    },
    recentArtIcon: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingTop: 8,
    },
    recentArtShine: {
      position: 'absolute',
      right: -20,
      top: -30,
      width: 100,
      height: 120,
      borderRadius: 50,
      backgroundColor: 'rgba(255,255,255,0.35)',
      transform: [{ rotate: '25deg' }],
    },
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
      overflow: 'hidden',
    },
    chartPlotBleed: { marginHorizontal: -18 },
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
    paymentsWindow: {
      marginTop: 10,
      maxHeight: 4 * 70,
      borderRadius: 18,
      backgroundColor: colors.white,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    paymentsWindowInner: { paddingVertical: 6, gap: 2 },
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
    modelMixCard: {
      backgroundColor: colors.white,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: colors.cardShadow,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.06,
      shadowRadius: 18,
      elevation: 4,
      marginTop: 6,
    },
    modelMixHead: { marginBottom: 12 },
    modelMixTitle: { fontSize: 16, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
    modelMixSub: { marginTop: 4, fontSize: 12, color: colors.mutedText, lineHeight: 17 },
    modelRow: { flexDirection: 'row', gap: 10 },
    modelTile: {
      flex: 1,
      borderRadius: 16,
      padding: 12,
      borderWidth: 1,
    },
    modelTileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    modelIcon: {
      width: 30,
      height: 30,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modelPct: { fontSize: 11, fontWeight: '800', color: colors.mutedText },
    modelChipLabel: { marginTop: 10, fontSize: 11, color: colors.mutedText, fontWeight: '700' },
    modelChipValue: { fontSize: 22, fontWeight: '900', color: colors.text, marginTop: 4, letterSpacing: -0.4 },
  });
}

export function LenderHomeScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeLenderHomeStyles(colors), [colors]);
  const navigation = useNavigation<HomeNav>();
  const dispatch = useAppDispatch();
  const { agreements, currentUserId, auth } = useAppSelector(s => s);
  const { showErrorToast } = useErrorToast();
  const [chartPeriod, setChartPeriod] = useState<ChartPeriod>('week');
  const [borrowers, setBorrowers] = useState<Array<{ id: string; name: string }>>([]);
  const [loadingBorrowers, setLoadingBorrowers] = useState(false);
  const [recentFocus, setRecentFocus] = useState<Array<{ agreementId: string; title: string; subtitle: string; pendingTotal: number }>>([]);
  const [upcomingPaymentsApi, setUpcomingPaymentsApi] = useState<UpcomingPayRow[]>([]);
  const [dashboardSummary, setDashboardSummary] = useState<{
    totalLent: number;
    dueNext30Sum: number;
    modelCounts: Record<AgreementModel, number>;
    modelTitles: Record<AgreementModel, string>;
  } | null>(null);
  const [recentIndex, setRecentIndex] = useState(0);
  const recentRef = React.useRef<ScrollView | null>(null);
  const [paymentHistoryPreview, setPaymentHistoryPreview] = useState<UpcomingPayRow[] | undefined>(undefined);
  const [paymentHistoryLoading, setPaymentHistoryLoading] = useState(false);
  const [upcomingPaymentsLoading, setUpcomingPaymentsLoading] = useState(false);

  useEffect(() => {
    dispatch(applyPenaltySweep());
  }, [dispatch]);

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      if (!auth.accessToken || !auth.refreshToken) {
        if (mounted) {
          setPaymentHistoryPreview(undefined);
          setPaymentHistoryLoading(false);
        }
        return;
      }
      if (mounted) setPaymentHistoryLoading(true);
      try {
        const result = await getPaymentsHistoryWithRefresh(
          { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
          { page: 1, limit: 10 },
        );
        if (!mounted) return;
        dispatch(
          setAuthTokens({
            accessToken: result.session.accessToken,
            refreshToken: result.session.refreshToken,
          }),
        );
        setPaymentHistoryPreview(result.data.map(mapPaymentHistoryApiRow));
      } catch {
        if (mounted) setPaymentHistoryPreview(undefined);
      } finally {
        if (mounted) setPaymentHistoryLoading(false);
      }
    };
    void run();
    return () => {
      mounted = false;
    };
  }, [auth.accessToken, auth.refreshToken, dispatch]);

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      if (!auth.accessToken || !auth.refreshToken) {
        if (mounted) {
          setUpcomingPaymentsApi([]);
          setUpcomingPaymentsLoading(false);
        }
        return;
      }
      if (mounted) setUpcomingPaymentsLoading(true);
      try {
        const result = await getUpcomingPaymentsWithRefresh(
          { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
          { page: 1, limit: 10 },
        );
        if (!mounted) return;
        dispatch(
          setAuthTokens({
            accessToken: result.session.accessToken,
            refreshToken: result.session.refreshToken,
          }),
        );
        setUpcomingPaymentsApi(result.data.map(mapUpcomingPaymentApiRow));
      } catch {
        if (mounted) setUpcomingPaymentsApi([]);
      } finally {
        if (mounted) setUpcomingPaymentsLoading(false);
      }
    };
    void run();
    return () => {
      mounted = false;
    };
  }, [auth.accessToken, auth.refreshToken, dispatch]);

  const reloadAllHomeData = useCallback(async () => {
    const accessToken = auth.accessToken;
    const refreshToken = auth.refreshToken;
    if (!accessToken || !refreshToken) return;
    let session = { accessToken, refreshToken };
    try {
      const hist = await getPaymentsHistoryWithRefresh(session, { page: 1, limit: 10 });
      session = hist.session;
      dispatch(setAuthTokens(session));
      setPaymentHistoryPreview(hist.data.map(mapPaymentHistoryApiRow));

      const up = await getUpcomingPaymentsWithRefresh(session, { page: 1, limit: 10 });
      session = up.session;
      dispatch(setAuthTokens(session));
      setUpcomingPaymentsApi(up.data.map(mapUpcomingPaymentApiRow));

      const dash = await getLenderDashboardWithRefresh(session, { type: 'daily' });
      session = dash.session;
      dispatch(setAuthTokens(session));
      const focusRows = (dash.data.focus ?? []).map(r => ({
        agreementId: r.loan_id,
        title: r.loan_name || 'Loan',
        subtitle: r.borrower_name || 'Borrower',
        pendingTotal: Number(r.amount || 0),
      }));
      const borrowerRows = (dash.data.borrowers ?? []).map(b => ({ id: b.borrower_id, name: b.name || 'Borrower' }));
      const modelDistributionRaw = dash.data.summary?.model_distribution;
      const modelTitles: Record<AgreementModel, string> = {
        'Interest First + Installment Principal': 'Flat',
        'Periodic Interest + Flexible Principal': 'Interest Periodic',
        'Profit Sharing': 'Profit Sharing',
      };
      const modelDistributionObj = Array.isArray(modelDistributionRaw)
        ? modelDistributionRaw.reduce<Record<string, number>>((acc, item) => {
            const key = String(item?.title ?? '')
              .trim()
              .toLowerCase()
              .replace(/\s+/g, '_');
            if (!key) return acc;
            acc[key] = Number(item?.value ?? 0);
            if (key === 'flat') {
              modelTitles['Interest First + Installment Principal'] = String(item?.title ?? '').trim() || 'Flat';
            } else if (key === 'interest_periodic') {
              modelTitles['Periodic Interest + Flexible Principal'] =
                String(item?.title ?? '').trim() || 'Interest Periodic';
            } else if (key === 'profit_sharing') {
              modelTitles['Profit Sharing'] = String(item?.title ?? '').trim() || 'Profit Sharing';
            }
            return acc;
          }, {})
        : (modelDistributionRaw ?? {});
      const modelCounts: Record<AgreementModel, number> = {
        'Interest First + Installment Principal': Number(modelDistributionObj.flat ?? 0),
        'Periodic Interest + Flexible Principal': Number(modelDistributionObj.interest_periodic ?? 0),
        'Profit Sharing': Number(modelDistributionObj.profit_sharing ?? 0),
      };
      setRecentFocus(focusRows);
      setBorrowers(borrowerRows);
      setDashboardSummary({
        totalLent: Number(dash.data.summary?.principal_outstanding ?? 0),
        dueNext30Sum: Number(dash.data.summary?.due_next_30_days ?? 0),
        modelCounts,
        modelTitles,
      });
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Unable to refresh home');
    }
  }, [auth.accessToken, auth.refreshToken, dispatch, showErrorToast]);

  const { refreshing, onRefresh } = usePullToRefresh(reloadAllHomeData);

  const parentNav = () => navigation.getParent();

  const lenderAgreements = useMemo(
    () => lenderAgreementsForCurrentUser(agreements, currentUserId),
    [agreements, currentUserId],
  );

  const storeStats = useMemo(() => {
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

  const stats = dashboardSummary ?? {
    totalLent: storeStats.totalLent,
    dueNext30Sum: 0,
    modelCounts: storeStats.modelCounts,
    modelTitles: {
      'Interest First + Installment Principal': 'Model 1',
      'Periodic Interest + Flexible Principal': 'Model 2',
      'Profit Sharing': 'Model 3',
    } as Record<AgreementModel, string>,
  };

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      if (!auth.accessToken || !auth.refreshToken) {
        if (mounted) {
          setRecentFocus([]);
          setBorrowers([]);
          setUpcomingPaymentsApi([]);
          setDashboardSummary(null);
        }
        return;
      }
      if (mounted) setLoadingBorrowers(true);
      try {
        const result = await getLenderDashboardWithRefresh(
          { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
          { type: 'daily' },
        );
        if (!mounted) return;
        dispatch(
          setAuthTokens({
            accessToken: result.session.accessToken,
            refreshToken: result.session.refreshToken,
          }),
        );
        const focusRows = (result.data.focus ?? []).map(r => ({
          agreementId: r.loan_id,
          title: r.loan_name || 'Loan',
          subtitle: r.borrower_name || 'Borrower',
          pendingTotal: Number(r.amount || 0),
        }));
        const borrowerRows = (result.data.borrowers ?? []).map(b => ({ id: b.borrower_id, name: b.name || 'Borrower' }));
        const modelDistributionRaw = result.data.summary?.model_distribution;
        const modelTitles: Record<AgreementModel, string> = {
          'Interest First + Installment Principal': 'Flat',
          'Periodic Interest + Flexible Principal': 'Interest Periodic',
          'Profit Sharing': 'Profit Sharing',
        };
        const modelDistributionObj = Array.isArray(modelDistributionRaw)
          ? modelDistributionRaw.reduce<Record<string, number>>((acc, item) => {
              const key = String(item?.title ?? '')
                .trim()
                .toLowerCase()
                .replace(/\s+/g, '_');
              if (!key) return acc;
              acc[key] = Number(item?.value ?? 0);
              if (key === 'flat') {
                modelTitles['Interest First + Installment Principal'] = String(item?.title ?? '').trim() || 'Flat';
              } else if (key === 'interest_periodic') {
                modelTitles['Periodic Interest + Flexible Principal'] =
                  String(item?.title ?? '').trim() || 'Interest Periodic';
              } else if (key === 'profit_sharing') {
                modelTitles['Profit Sharing'] = String(item?.title ?? '').trim() || 'Profit Sharing';
              }
              return acc;
            }, {})
          : (modelDistributionRaw ?? {});
        const modelCounts: Record<AgreementModel, number> = {
          'Interest First + Installment Principal': Number(modelDistributionObj.flat ?? 0),
          'Periodic Interest + Flexible Principal': Number(modelDistributionObj.interest_periodic ?? 0),
          'Profit Sharing': Number(modelDistributionObj.profit_sharing ?? 0),
        };
        setRecentFocus(focusRows);
        setBorrowers(borrowerRows);
        setDashboardSummary({
          totalLent: Number(result.data.summary?.principal_outstanding ?? 0),
          dueNext30Sum: Number(result.data.summary?.due_next_30_days ?? 0),
          modelCounts,
          modelTitles,
        });
      } catch (e) {
        if (mounted) {
          setRecentFocus([]);
          setBorrowers([]);
          setDashboardSummary(null);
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
  }, [auth.accessToken, auth.refreshToken, dispatch, showErrorToast]);

  useEffect(() => {
    if (recentFocus.length <= 1) return;
    const t = setInterval(() => {
      setRecentIndex(prev => {
        const next = (prev + 1) % recentFocus.length;
        const x = next * (RECENT_CARD_W + RECENT_CARD_GAP);
        recentRef.current?.scrollTo({ x, animated: true });
        return next;
      });
    }, 3500);
    return () => clearInterval(t);
  }, [recentFocus.length]);

  const { chartXLabels, chartValues, chartPeakIndex, chartHeadlineTotal } = useMemo(() => {
    const { labels, buckets, peakIndex, totalInView } = buildCollectionsTrend(
      lenderAgreements,
      chartPeriod,
    );
    if (totalInView < 1) {
      const floor = Math.max(15000, Math.round(storeStats.totalLent * 0.06));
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
  }, [lenderAgreements, chartPeriod, storeStats.totalLent]);

  const upcomingPayments = useMemo(() => upcomingPaymentsApi.slice(0, 10), [upcomingPaymentsApi]);

  const receivedPayments = useMemo(() => {
    if (paymentHistoryPreview !== undefined) return paymentHistoryPreview;
    const rows = buildReceivedPaymentRows(lenderAgreements).slice(0, 10);
    if (rows.length > 0) return rows;
    return [...SAMPLE_RECEIVED_PAYMENTS];
  }, [lenderAgreements, paymentHistoryPreview]);

  const tabNavigate = (name: string, params?: Record<string, unknown>) => {
    const nav = parentNav() as { navigate: (n: string, p?: Record<string, unknown>) => void } | undefined;
    nav?.navigate(name, params);
  };

  const openRecentFocusSeeAll = () => navigation.navigate('HomeSeeAllRecentFocus');

  const openUpcomingSeeAll = () => navigation.navigate('HomeSeeAllUpcoming');

  const openReceivedSeeAll = () => navigation.navigate('HomeSeeAllReceived');

  const openAgreementDetail = (agreementId: string) =>
    tabNavigate('LenderAgreements', { screen: 'AgreementDetail', params: { agreementId } });

  const openBorrowersList = () => navigation.navigate('HomeSeeAllBorrowers');

  const openBorrower = (borrowerId: string, borrowerName: string) =>
    tabNavigate('LenderBorrowers', { screen: 'BorrowerDashboard', params: { borrowerId, borrowerName } });

  const openCreateBorrower = () => tabNavigate('LenderBorrowers', { screen: 'CreateBorrower' });

  const activeCount = lenderAgreements.filter(a => a.status === 'Active' || a.status === 'Overdue').length;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <RefreshableScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
      >
        <TabScreenHeader title="Investor home" variant="lender" />

        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Portfolio at a glance</Text>
          <Text style={styles.heroSub}>
            {activeCount === 0
              ? 'No active agreements yet — add a borrower to get started.'
              : `You are tracking ${activeCount} active ${activeCount === 1 ? 'agreement' : 'agreements'}.`}
          </Text>
        </View>

        <View style={styles.heroStatsStack}>
          <StatHeroCard
            title="Principal outstanding"
            value={formatInrLakhCrore(stats.totalLent)}
            variant="purple"
            styles={styles}
          />
          <StatHeroCard
            title="Due in next 30 days"
            value={formatInrLakhCrore(stats.dueNext30Sum)}
            variant="teal"
            styles={styles}
          />
        </View>

        <SectionHeader title="Your borrowers" onSeeAll={openBorrowersList} styles={styles} />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.borrowersRow}
        >
          <Pressable
            style={styles.addCircle}
            onPress={openCreateBorrower}
            accessibilityRole="button"
            accessibilityLabel="Add borrower"
          >
            <Ionicons name="add" size={28} color={colors.white} />
          </Pressable>
          {loadingBorrowers
            ? [0, 1, 2, 3].map(i => (
                <View key={`home-borrower-skeleton-${i}`} style={styles.borrowerItem}>
                  <SkeletonBlock style={styles.avatar} />
                  <SkeletonBlock style={styles.borrowerNameSkeleton} />
                </View>
              ))
            : null}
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

        <SectionHeader title="Recent focus" onSeeAll={openRecentFocusSeeAll} styles={styles} />
        {recentFocus.length > 0 ? (
          <ScrollView
            ref={r => {
              recentRef.current = r;
            }}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.recentRow}
            snapToInterval={RECENT_CARD_W + RECENT_CARD_GAP}
            decelerationRate="fast"
            onMomentumScrollEnd={e => {
              const x = e.nativeEvent.contentOffset.x;
              const idx = Math.round(x / (RECENT_CARD_W + RECENT_CARD_GAP));
              setRecentIndex(Math.max(0, Math.min(idx, recentFocus.length - 1)));
            }}
          >
            {recentFocus.map((item, i) => (
              <RecentFocusCard
                key={`rf-${item.agreementId}-${i}`}
                title={item.title}
                subtitle={item.subtitle}
                pendingTotal={item.pendingTotal}
                themeIndex={i}
                onPress={() => openAgreementDetail(item.agreementId)}
                colors={colors}
                styles={styles}
              />
            ))}
          </ScrollView>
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
          <View style={styles.chartPlotBleed}>
            <EarningsVsPaymentsChart
              values={chartValues}
              peakIndex={chartPeakIndex}
              xLabels={chartXLabels}
            />
          </View>
        </View>

        <SectionHeader title="Upcoming payments" onSeeAll={openUpcomingSeeAll} styles={styles} />
        {upcomingPaymentsLoading ? (
          <View style={[styles.upcomingEmpty, { paddingVertical: 20 }]}>
            <ActivityIndicator color={colors.primary} />
            <Text style={[styles.upcomingEmptyText, { marginTop: 8 }]}>Loading upcoming…</Text>
          </View>
        ) : upcomingPayments.length === 0 ? (
          <View style={styles.upcomingEmpty}>
            <Text style={styles.upcomingEmptyText}>No pending instalments to collect.</Text>
          </View>
        ) : (
          <View style={styles.paymentsWindow}>
            <ScrollView nestedScrollEnabled showsVerticalScrollIndicator contentContainerStyle={styles.paymentsWindowInner}>
              {upcomingPayments.map((row, index) => (
                <UpcomingPaymentRow
                  key={`up-${index}-${row.agreementId}-${row.paymentId}-${row.dueDate}`}
                  row={row}
                  index={index}
                  featured={index === 0}
                  onPress={() => {
                    if (row.agreementId) openAgreementDetail(row.agreementId);
                  }}
                />
              ))}
            </ScrollView>
          </View>
        )}

        <View style={styles.modelMixCard}>
          <View style={styles.modelMixHead}>
            <Text style={styles.modelMixTitle}>Model mix</Text>
            <Text style={styles.modelMixSub}>Distribution of your agreements by model</Text>
          </View>
          <View style={styles.modelRow}>
            {(
              [
                {
                  label: stats.modelTitles['Interest First + Installment Principal'],
                  key: 'Interest First + Installment Principal',
                  icon: 'trending-up',
                  tint: colors.primarySoft,
                  border: colors.primaryBorder,
                  iconBg: 'rgba(61,90,254,0.12)',
                  iconColor: colors.primary,
                },
                {
                  label: stats.modelTitles['Periodic Interest + Flexible Principal'],
                  key: 'Periodic Interest + Flexible Principal',
                  icon: 'swap-horizontal',
                  tint: colors.pistaSoft,
                  border: 'rgba(13,148,136,0.22)',
                  iconBg: 'rgba(13,148,136,0.10)',
                  iconColor: colors.pistaDeep,
                },
                {
                  label: stats.modelTitles['Profit Sharing'],
                  key: 'Profit Sharing',
                  icon: 'pie-chart',
                  tint: colors.purpleSoft,
                  border: colors.purpleBorder,
                  iconBg: 'rgba(124,58,237,0.10)',
                  iconColor: colors.purple,
                },
              ] as const
            ).map(m => {
              const count = stats.modelCounts[m.key];
              const total = Object.values(stats.modelCounts).reduce((s, v) => s + v, 0) || 1;
              const pct = Math.round((count / total) * 100);
              return (
                <View key={m.key} style={[styles.modelTile, { backgroundColor: m.tint, borderColor: m.border }]}>
                  <View style={styles.modelTileTop}>
                    <View style={[styles.modelIcon, { backgroundColor: m.iconBg }]}>
                      <Ionicons name={m.icon} size={16} color={m.iconColor} />
                    </View>
                    <Text style={styles.modelPct}>{pct}%</Text>
                  </View>
                  <Text style={styles.modelChipLabel}>{m.label}</Text>
                  <Text style={styles.modelChipValue}>{count}</Text>
                </View>
              );
            })}
          </View>
        </View>
        
        <SectionHeader title="Payment history" onSeeAll={openReceivedSeeAll} styles={styles} />
        {paymentHistoryLoading ? (
          <View style={[styles.upcomingEmpty, { paddingVertical: 20 }]}>
            <ActivityIndicator color={colors.primary} />
            <Text style={[styles.upcomingEmptyText, { marginTop: 8 }]}>Loading payments…</Text>
          </View>
        ) : receivedPayments.length === 0 ? (
          <View style={styles.upcomingEmpty}>
            <Text style={styles.upcomingEmptyText}>No payment records in this view yet.</Text>
          </View>
        ) : (
          <View style={styles.paymentsWindow}>
            <ScrollView nestedScrollEnabled showsVerticalScrollIndicator contentContainerStyle={styles.paymentsWindowInner}>
              {receivedPayments.map((row, index) => (
                <ReceivedPaymentRow
                  key={`rc-${index}-${row.agreementId}-${row.paymentId}-${row.dueDate}`}
                  row={row}
                  index={index}
                  featured={index === 0}
                  onPress={() => openAgreementDetail(row.agreementId)}
                />
              ))}
            </ScrollView>
          </View>
        )}


      </RefreshableScrollView>
    </SafeAreaView>
  );
}

