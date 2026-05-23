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
import { formatCompactInr, formatInr, formatInrLakhCrore, formatInrLakhCrs, initials } from '../../utils/currency';
import { EarningsVsPaymentsChart } from '../../components/dashboard/EarningsVsPaymentsChart';
import type { AgreementModel } from '../../types';
import {
  type ChartPeriod,
} from '../utils/collectionsTrendBuckets';
import {
  enrichPaymentRowsBorrowerFromAgreements,
  lenderAgreementsForCurrentUser,
  mapDashboardRecentReceivedToPayRows,
  mapDashboardUpcomingPaymentsToPayRows,
} from '../utils/lenderHomeLists';
import {
  getLenderDashboardWithRefresh,
  type LenderDashboardFocusRow,
  type LenderDashboardRecentReceivedPaymentRow,
  type LenderDashboardSummary,
  type LenderDashboardTrendRow,
  type LenderDashboardUpcomingPaymentRow,
} from '../../auth/api';
import { useErrorToast } from '../../components/ErrorToastProvider';
import { SkeletonBlock } from '../../components/SkeletonBlock';
import { buildAppRefreshControl } from '../../components/AppRefreshControl';
import { RefreshableScrollView } from '../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { sampleLenderDashboardTrendForType } from '../fixtures/lenderDashboardTrendSamples';

const BASE_LENDER_CURVE = [52, 78, 108, 186, 124, 86];

const MODEL_MIX_ORDER: AgreementModel[] = [
  'Interest First + Installment Principal',
  'Periodic Interest + Flexible Principal',
  'Profit Sharing',
];

/**
 * When true, the collections chart uses dummy `trend` from `sampleLenderDashboardTrendForType(period)`
 * instead of API `dashboardTrend`. Set **false** when the backend returns real trend data.
 * Full dummy JSON: `LENDER_DASHBOARD_DUMMY_COLLECTION_TREND_ALL_JSON` in `lenderDashboardTrendSamples.ts`.
 */
const USE_SAMPLE_LENDER_DASHBOARD_TREND = false;

const AVATAR_RING = ['#7C3AED', '#0D9488', '#3D5AFE', '#0EA5E9', '#059669', '#C026D3'] as const;

const { width: SCREEN_W } = Dimensions.get('window');
const RECENT_CARD_W = Math.min(420, Math.round((SCREEN_W - 40) * 0.88));
const RECENT_CARD_GAP = 12;
type DashboardPaymentBundle = {
  upcoming: LenderDashboardUpcomingPaymentRow[];
  recent: LenderDashboardRecentReceivedPaymentRow[];
  focus: LenderDashboardFocusRow[];
};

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
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

function mapChartPeriodToDashboardType(period: ChartPeriod): 'daily' | 'weekly' | 'monthly' | 'yearly' {
  if (period === 'day') return 'daily';
  if (period === 'week') return 'weekly';
  if (period === 'month') return 'monthly';
  return 'yearly';
}

function parseDashboardTrendRows(raw: unknown): LenderDashboardTrendRow[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(item => {
      if (!item || typeof item !== 'object') return null;
      const r = item as Record<string, unknown>;
      const period = String(r.period ?? '').trim();
      const label = String(r.label ?? '').trim() || period;
      const total_collection = Number(r.total_collection ?? r.total) || 0;
      if (!period) return null;
      const row: LenderDashboardTrendRow = { period, label, total_collection };
      const hasP =
        'principal_collection' in r || 'principal' in r || 'total_principal' in r || 'principal_amount' in r;
      const hasI =
        'interest_collection' in r || 'interest' in r || 'total_interest' in r || 'interest_amount' in r;
      if (hasP || hasI) {
        row.principal_collection =
          Number(r.principal_collection ?? r.principal ?? r.total_principal ?? r.principal_amount ?? 0) || 0;
        row.interest_collection =
          Number(r.interest_collection ?? r.interest ?? r.total_interest ?? r.interest_amount ?? 0) || 0;
      }
      return row;
    })
    .filter(Boolean) as LenderDashboardTrendRow[];
}

/** Donut uses `summary.model_distribution` as returned by the API (`title` + `value` per row). */
function parseModelMixRowsFromSummary(
  raw: LenderDashboardSummary['model_distribution'] | null | undefined,
): { title: string; value: number }[] {
  if (raw == null) return [];
  if (Array.isArray(raw)) {
    return raw
      .map(item => {
        if (!item || typeof item !== 'object') return null;
        const t = item as { title?: unknown; value?: unknown };
        const title = String(t.title ?? '').trim() || 'Model';
        const value = Number(t.value) || 0;
        return { title, value };
      })
      .filter((x): x is { title: string; value: number } => x != null);
  }
  const o = raw as Record<string, unknown>;
  const rows: { title: string; value: number }[] = [];
  if (typeof o.flat === 'number' && !Number.isNaN(o.flat)) {
    rows.push({ title: 'Flat', value: o.flat });
  }
  if (typeof o.interest_periodic === 'number' && !Number.isNaN(o.interest_periodic)) {
    rows.push({ title: 'Interest Periodic', value: o.interest_periodic });
  }
  if (typeof o.profit_sharing === 'number' && !Number.isNaN(o.profit_sharing)) {
    rows.push({ title: 'Profit Sharing', value: o.profit_sharing });
  }
  return rows;
}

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
    chartHeadlineSplit: {
      marginTop: 10,
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 20,
    },
    chartHeadlineSplitCol: { minWidth: '42%' as const, flex: 1 },
    chartHeadlineSplitLabel: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.mutedText,
      textTransform: 'uppercase',
      letterSpacing: 0.6,
      marginBottom: 4,
    },
    chartHeadlineSplitValueInterest: {
      color: colors.pistaDeep,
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
      overflow: 'hidden',
    },
    modelMixHead: { marginBottom: 14 },
    modelMixTitle: { fontSize: 16, fontWeight: '800', color: colors.text, letterSpacing: -0.2 },
    modelMixSub: { marginTop: 4, fontSize: 12, color: colors.mutedText, lineHeight: 17 },
    modelMixCardsRow: {
      flexDirection: 'row',
      gap: 10,
      alignItems: 'stretch',
      width: '100%',
    },
    modelMixCardsScrollContent: {
      flexDirection: 'row',
      gap: 10,
      alignItems: 'stretch',
      paddingRight: 4,
    },
    modelMixMiniCard: {
      flex: 1,
      flexShrink: 1,
      minWidth: 0,
      borderRadius: 16,
      paddingHorizontal: 8,
      paddingTop: 12,
      paddingBottom: 14,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: 'rgba(15,23,42,0.06)',
    },
    modelMixMiniCardCarousel: {
      width: 138,
      flexGrow: 0,
      flexShrink: 0,
    },
    modelMixMiniTop: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      marginBottom: 10,
    },
    modelMixIconSq: {
      width: 30,
      height: 30,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modelMixPct: {
      fontSize: 11,
      fontWeight: '700',
      color: colors.mutedText,
      marginTop: 2,
    },
    modelMixMiniName: {
      fontSize: 12,
      fontWeight: '600',
      color: colors.mutedText,
      lineHeight: 16,
      minHeight: 32,
    },
    modelMixMiniValue: {
      marginTop: 6,
      fontSize: 22,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.6,
      fontVariant: ['tabular-nums'],
    },
    sectionSkeletonWrap: {
      marginTop: 10,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.white,
      padding: 12,
      gap: 10,
    },
    paymentRowSkeleton: {
      height: 58,
      borderRadius: 12,
    },
    recentCardSkeleton: {
      width: RECENT_CARD_W,
      height: 170,
      borderRadius: 20,
    },
    chartTitleSkeleton: { width: 160, height: 18, borderRadius: 7 },
    chartSubSkeleton: { width: '75%', height: 12, borderRadius: 6 },
    chartHeadlineSkeleton: { width: 220, height: 28, borderRadius: 8, marginTop: 6 },
    periodChipSkeleton: { width: 78, height: 30, borderRadius: 999 },
    chartPlotSkeleton: { width: '100%', height: 190, borderRadius: 16 },
    modelCardSkeleton: {
      flex: 1,
      flexShrink: 1,
      minWidth: 0,
      height: 132,
      borderRadius: 16,
    },
    heroStatSkeleton: {
      width: '100%',
      height: 96,
      borderRadius: 18,
    },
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
  const [dashboardPaymentBundle, setDashboardPaymentBundle] = useState<DashboardPaymentBundle | null>(null);
  const [dashboardSummary, setDashboardSummary] = useState<{
    totalLent: number;
    dueNext30Sum: number;
    modelCounts: Record<AgreementModel, number>;
    modelTitles: Record<AgreementModel, string>;
    /** `summary.model_distribution` from lender-dashboard (exact titles from API). */
    modelMixRows: { title: string; value: number }[];
  } | null>(null);
  const [recentIndex, setRecentIndex] = useState(0);
  const recentRef = React.useRef<ScrollView | null>(null);
  const [paymentHistoryLoading, setPaymentHistoryLoading] = useState(true);
  const [upcomingPaymentsLoading, setUpcomingPaymentsLoading] = useState(true);
  const [dashboardTrend, setDashboardTrend] = useState<LenderDashboardTrendRow[]>([]);

  useEffect(() => {
    dispatch(applyPenaltySweep());
  }, [dispatch]);

  const reloadAllHomeData = useCallback(async () => {
    const accessToken = auth.accessToken;
    const refreshToken = auth.refreshToken;
    if (!accessToken || !refreshToken) return;
    let session = { accessToken, refreshToken };
    try {
      const dash = await getLenderDashboardWithRefresh(session, {
        type: mapChartPeriodToDashboardType(chartPeriod),
      });
      session = dash.session;
      dispatch(setAuthTokens(session));
      setDashboardTrend(parseDashboardTrendRows(dash.data.trend));
      setDashboardPaymentBundle({
        upcoming: dash.data.upcoming_payments ?? [],
        recent: dash.data.recent_received_payments ?? [],
        focus: dash.data.focus ?? [],
      });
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
            } else if (key === 'profit_sharing' || key === 'profit_share') {
              modelTitles['Profit Sharing'] = String(item?.title ?? '').trim() || 'Profit Sharing';
            }
            return acc;
          }, {})
        : (modelDistributionRaw ?? {});
      const modelCounts: Record<AgreementModel, number> = {
        'Interest First + Installment Principal': Number(modelDistributionObj.flat ?? 0),
        'Periodic Interest + Flexible Principal': Number(modelDistributionObj.interest_periodic ?? 0),
        'Profit Sharing': Number(
          modelDistributionObj.profit_sharing ??
            (modelDistributionObj as Record<string, number>).profit_share ??
            0,
        ),
      };
      setRecentFocus(focusRows);
      setBorrowers(borrowerRows);
      setDashboardSummary({
        totalLent: Number(dash.data.summary?.principal_outstanding ?? 0),
        dueNext30Sum: Number(dash.data.summary?.due_next_30_days ?? 0),
        modelCounts,
        modelTitles,
        modelMixRows: parseModelMixRowsFromSummary(dash.data.summary?.model_distribution),
      });
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Unable to refresh home');
    }
  }, [auth.accessToken, auth.refreshToken, chartPeriod, dispatch, showErrorToast]);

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
    modelMixRows: [] as { title: string; value: number }[],
  };

  const modelMixCards = useMemo(() => {
    const visuals: {
      icon: keyof typeof Ionicons.glyphMap;
      cardBg: string;
      iconBg: string;
    }[] = [
      { icon: 'trending-up', cardBg: colors.cardBlue, iconBg: colors.primary },
      { icon: 'swap-horizontal', cardBg: colors.cardPista, iconBg: colors.pistaDeep },
      { icon: 'pie-chart', cardBg: colors.purpleSoft, iconBg: colors.purple },
      { icon: 'wallet', cardBg: colors.warningSoft, iconBg: colors.pistaDeep },
      { icon: 'cash-outline', cardBg: colors.cardRose, iconBg: colors.danger },
    ];
    const rows =
      stats.modelMixRows.length > 0
        ? stats.modelMixRows
        : MODEL_MIX_ORDER.map(model => ({
            title: stats.modelTitles[model],
            value: Number(stats.modelCounts[model]) || 0,
          }));
    const total = rows.reduce((sum, row) => sum + (Number(row.value) || 0), 0);
    return rows.map((row, i) => ({
      key: `${String(row.title).trim().toLowerCase().replace(/\s+/g, '_')}-${i}`,
      label: String(row.title ?? 'Model').trim() || 'Model',
      value: Number(row.value) || 0,
      pct: total > 0 ? Math.round(((Number(row.value) || 0) / total) * 100) : 0,
      ...visuals[i % visuals.length],
    }));
  }, [
    colors.cardBlue,
    colors.cardPista,
    colors.cardRose,
    colors.danger,
    colors.pistaDeep,
    colors.primary,
    colors.purple,
    colors.purpleSoft,
    colors.warningSoft,
    stats.modelCounts,
    stats.modelMixRows,
    stats.modelTitles,
  ]);

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      if (!auth.accessToken || !auth.refreshToken) {
        if (mounted) {
          setRecentFocus([]);
          setBorrowers([]);
          setDashboardPaymentBundle(null);
          setDashboardSummary(null);
          setUpcomingPaymentsLoading(false);
          setPaymentHistoryLoading(false);
        }
        return;
      }
      if (mounted) {
        setLoadingBorrowers(true);
        setUpcomingPaymentsLoading(true);
        setPaymentHistoryLoading(true);
      }
      try {
        const result = await getLenderDashboardWithRefresh(
          { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
          { type: mapChartPeriodToDashboardType(chartPeriod) },
        );
        if (!mounted) return;
        dispatch(
          setAuthTokens({
            accessToken: result.session.accessToken,
            refreshToken: result.session.refreshToken,
          }),
        );
        setDashboardTrend(parseDashboardTrendRows(result.data.trend));
        setDashboardPaymentBundle({
          upcoming: result.data.upcoming_payments ?? [],
          recent: result.data.recent_received_payments ?? [],
          focus: result.data.focus ?? [],
        });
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
              } else if (key === 'profit_sharing' || key === 'profit_share') {
                modelTitles['Profit Sharing'] = String(item?.title ?? '').trim() || 'Profit Sharing';
              }
              return acc;
            }, {})
          : (modelDistributionRaw ?? {});
        const modelCounts: Record<AgreementModel, number> = {
          'Interest First + Installment Principal': Number(modelDistributionObj.flat ?? 0),
          'Periodic Interest + Flexible Principal': Number(modelDistributionObj.interest_periodic ?? 0),
          'Profit Sharing': Number(
            modelDistributionObj.profit_sharing ??
              (modelDistributionObj as Record<string, number>).profit_share ??
              0,
          ),
        };
        setRecentFocus(focusRows);
        setBorrowers(borrowerRows);
        setDashboardSummary({
          totalLent: Number(result.data.summary?.principal_outstanding ?? 0),
          dueNext30Sum: Number(result.data.summary?.due_next_30_days ?? 0),
          modelCounts,
          modelTitles,
          modelMixRows: parseModelMixRowsFromSummary(result.data.summary?.model_distribution),
        });
      } catch (e) {
        if (mounted) {
          setRecentFocus([]);
          setBorrowers([]);
          setDashboardSummary(null);
          setDashboardTrend([]);
          setDashboardPaymentBundle(null);
          showErrorToast(e instanceof Error ? e.message : 'Unable to load borrowers');
        }
      } finally {
        if (mounted) {
          setLoadingBorrowers(false);
          setUpcomingPaymentsLoading(false);
          setPaymentHistoryLoading(false);
        }
      }
    };
    void run();
    return () => {
      mounted = false;
    };
  }, [auth.accessToken, auth.refreshToken, chartPeriod, dispatch, showErrorToast]);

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

  const {
    chartXLabels,
    chartValues,
    chartInterestValues,
    chartPeakIndex,
    chartHeadlineTotal,
    chartHeadlinePrincipal,
    chartHeadlineInterest,
    chartCollectionHasSplit,
  } = useMemo(() => {
    const trendRows = USE_SAMPLE_LENDER_DASHBOARD_TREND
      ? sampleLenderDashboardTrendForType(mapChartPeriodToDashboardType(chartPeriod))
      : dashboardTrend;
    const labels = trendRows.map(x => x.label);
    const hasSplit =
      trendRows.length > 0 &&
      trendRows.some(r => r.principal_collection != null && r.interest_collection != null);

    if (trendRows.length > 0 && hasSplit) {
      const principalBuckets = trendRows.map(x => Number(x.principal_collection) || 0);
      const interestBuckets = trendRows.map(x => Number(x.interest_collection) || 0);
      const combined = principalBuckets.map((p, i) => p + (interestBuckets[i] ?? 0));
      const totalInView = combined.reduce((sum, val) => sum + val, 0);
      const principalSum = principalBuckets.reduce((s, v) => s + v, 0);
      const interestSum = interestBuckets.reduce((s, v) => s + v, 0);
      const peakIndex = combined.length
        ? combined.reduce((best, cur, idx, arr) => (cur > arr[best] ? idx : best), 0)
        : 0;
      return {
        chartXLabels: labels,
        chartValues: principalBuckets,
        chartInterestValues: interestBuckets,
        chartPeakIndex: peakIndex,
        chartHeadlineTotal: totalInView,
        chartHeadlinePrincipal: principalSum,
        chartHeadlineInterest: interestSum,
        chartCollectionHasSplit: true,
      };
    }

    const buckets = trendRows.map(x => Number(x.total_collection) || 0);
    const totalInView = buckets.reduce((sum, val) => sum + val, 0);
    const peakIndex = buckets.length
      ? buckets.reduce((best, cur, idx, arr) => (cur > arr[best] ? idx : best), 0)
      : 0;
    if (trendRows.length > 0) {
      return {
        chartXLabels: labels,
        chartValues: buckets,
        chartInterestValues: undefined as number[] | undefined,
        chartPeakIndex: peakIndex,
        chartHeadlineTotal: totalInView,
        chartHeadlinePrincipal: 0,
        chartHeadlineInterest: 0,
        chartCollectionHasSplit: false,
      };
    }

    const demo = sampleLenderDashboardTrendForType(mapChartPeriodToDashboardType(chartPeriod));
    const demoHasSplit = demo.some(
      r => r.principal_collection != null && r.interest_collection != null,
    );
    if (demo.length > 0 && demoHasSplit) {
      const principalBuckets = demo.map(x => Number(x.principal_collection) || 0);
      const interestBuckets = demo.map(x => Number(x.interest_collection) || 0);
      const combined = principalBuckets.map((p, i) => p + (interestBuckets[i] ?? 0));
      const demoPeak = combined.length
        ? combined.reduce((best, cur, idx, arr) => (cur > arr[best] ? idx : best), 0)
        : 0;
      const principalSum = principalBuckets.reduce((s, v) => s + v, 0);
      const interestSum = interestBuckets.reduce((s, v) => s + v, 0);
      return {
        chartXLabels: demo.map(d => d.label),
        chartValues: principalBuckets,
        chartInterestValues: interestBuckets,
        chartPeakIndex: demoPeak,
        chartHeadlineTotal: principalSum + interestSum,
        chartHeadlinePrincipal: principalSum,
        chartHeadlineInterest: interestSum,
        chartCollectionHasSplit: true,
      };
    }

    const floor = Math.max(15000, Math.round(storeStats.totalLent * 0.06));
    const series = BASE_LENDER_CURVE.map(v => Math.round((v / 200) * floor));
    return {
      chartXLabels: ['No', 'Data', 'Yet', '', '', ''],
      chartValues: series,
      chartInterestValues: undefined as number[] | undefined,
      chartPeakIndex: 3,
      chartHeadlineTotal: 0,
      chartHeadlinePrincipal: 0,
      chartHeadlineInterest: 0,
      chartCollectionHasSplit: false,
    };
  }, [chartPeriod, dashboardTrend, storeStats.totalLent]);

  const upcomingPayments = useMemo(() => {
    if (!dashboardPaymentBundle) return [];
    return enrichPaymentRowsBorrowerFromAgreements(
      mapDashboardUpcomingPaymentsToPayRows(
        dashboardPaymentBundle.upcoming,
        dashboardPaymentBundle.focus,
        lenderAgreements,
      ).slice(0, 10),
      lenderAgreements,
    );
  }, [dashboardPaymentBundle, lenderAgreements]);

  const receivedPayments = useMemo(() => {
    if (!dashboardPaymentBundle) return [];
    return enrichPaymentRowsBorrowerFromAgreements(
      mapDashboardRecentReceivedToPayRows(
        dashboardPaymentBundle.recent,
        dashboardPaymentBundle.focus,
        lenderAgreements,
      ).slice(0, 10),
      lenderAgreements,
    );
  }, [dashboardPaymentBundle, lenderAgreements]);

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
  const showHomeSkeleton =
    (loadingBorrowers || upcomingPaymentsLoading || paymentHistoryLoading) &&
    dashboardPaymentBundle == null &&
    dashboardSummary == null &&
    dashboardTrend.length === 0;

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
          {showHomeSkeleton ? (
            <>
              <SkeletonBlock style={styles.heroStatSkeleton} />
              <SkeletonBlock style={styles.heroStatSkeleton} />
            </>
          ) : (
            <>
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
            </>
          )}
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
        {showHomeSkeleton ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentRow}>
            {[0, 1].map(i => (
              <SkeletonBlock key={`recent-skeleton-${i}`} style={styles.recentCardSkeleton} />
            ))}
          </ScrollView>
        ) : recentFocus.length > 0 ? (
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
          {showHomeSkeleton ? (
            <View style={{ gap: 10 }}>
              <SkeletonBlock style={styles.chartTitleSkeleton} />
              <SkeletonBlock style={styles.chartSubSkeleton} />
              <SkeletonBlock style={styles.chartHeadlineSkeleton} />
              <View style={styles.periodRow}>
                {[0, 1].map(i => (
                  <SkeletonBlock key={`period-skeleton-${i}`} style={styles.periodChipSkeleton} />
                ))}
              </View>
              <SkeletonBlock style={styles.chartPlotSkeleton} />
            </View>
          ) : (
            <>
              <Text style={styles.chartTitle}>Collections trend</Text>
              <Text style={styles.chartSubtitle}>Accepted repayments in the selected window (due-date basis).</Text>
              {chartCollectionHasSplit ? (
                chartHeadlineTotal > 0 ? (
                  <View style={styles.chartHeadlineSplit}>
                    <View style={styles.chartHeadlineSplitCol}>
                      <Text style={styles.chartHeadlineSplitLabel}>Principal</Text>
                      <Text style={styles.chartHeadline}>{formatInrLakhCrs(chartHeadlinePrincipal)}</Text>
                    </View>
                    <View style={styles.chartHeadlineSplitCol}>
                      <Text style={styles.chartHeadlineSplitLabel}>Interest</Text>
                      <Text style={[styles.chartHeadline, styles.chartHeadlineSplitValueInterest]}>
                        {formatInrLakhCrs(chartHeadlineInterest)}
                      </Text>
                    </View>
                  </View>
                ) : (
                  <Text style={styles.chartHeadlineMuted}>No accepted repayments in this view yet</Text>
                )
              ) : chartHeadlineTotal > 0 ? (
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
                  variant="collectionTrend"
                  values={chartValues}
                  secondaryValues={chartInterestValues}
                  peakIndex={chartPeakIndex}
                  xLabels={chartXLabels}
                  showSelectionCursor={false}
                />
              </View>
            </>
          )}
        </View>

        <SectionHeader title="Upcoming payments" onSeeAll={openUpcomingSeeAll} styles={styles} />
        {showHomeSkeleton ? (
          <View style={styles.sectionSkeletonWrap}>
            {[0, 1, 2].map(i => (
              <SkeletonBlock key={`upcoming-skeleton-${i}`} style={styles.paymentRowSkeleton} />
            ))}
          </View>
        ) : upcomingPaymentsLoading ? (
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
          {showHomeSkeleton ? (
            <View style={styles.modelMixCardsRow}>
              {[0, 1, 2].map(i => (
                <SkeletonBlock key={`model-skeleton-${i}`} style={styles.modelCardSkeleton} />
              ))}
            </View>
          ) : modelMixCards.length > 3 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.modelMixCardsScrollContent}>
              {modelMixCards.map(row => (
                <View
                  key={row.key}
                  style={[styles.modelMixMiniCard, styles.modelMixMiniCardCarousel, { backgroundColor: row.cardBg }]}
                  accessibilityLabel={`${row.label}, ${row.value} agreements, ${row.pct} percent`}
                >
                  <View style={styles.modelMixMiniTop}>
                    <View style={[styles.modelMixIconSq, { backgroundColor: row.iconBg }]}>
                      <Ionicons name={row.icon} size={17} color="#FFFFFF" />
                    </View>
                    <Text style={styles.modelMixPct}>{row.pct}%</Text>
                  </View>
                  <Text style={styles.modelMixMiniName} numberOfLines={2}>
                    {row.label}
                  </Text>
                  <Text style={styles.modelMixMiniValue}>{row.value}</Text>
                </View>
              ))}
            </ScrollView>
          ) : (
            <View style={styles.modelMixCardsRow}>
              {modelMixCards.map(row => (
                <View
                  key={row.key}
                  style={[styles.modelMixMiniCard, { backgroundColor: row.cardBg }]}
                  accessibilityLabel={`${row.label}, ${row.value} agreements, ${row.pct} percent`}
                >
                  <View style={styles.modelMixMiniTop}>
                    <View style={[styles.modelMixIconSq, { backgroundColor: row.iconBg }]}>
                      <Ionicons name={row.icon} size={17} color="#FFFFFF" />
                    </View>
                    <Text style={styles.modelMixPct}>{row.pct}%</Text>
                  </View>
                  <Text style={styles.modelMixMiniName} numberOfLines={2}>
                    {row.label}
                  </Text>
                  <Text style={styles.modelMixMiniValue}>{row.value}</Text>
                </View>
              ))}
            </View>
          )}
        </View>
        
        <SectionHeader title="Payment history" onSeeAll={openReceivedSeeAll} styles={styles} />
        {showHomeSkeleton ? (
          <View style={styles.sectionSkeletonWrap}>
            {[0, 1, 2].map(i => (
              <SkeletonBlock key={`received-skeleton-${i}`} style={styles.paymentRowSkeleton} />
            ))}
          </View>
        ) : paymentHistoryLoading ? (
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
                  onPress={() => {
                    if (row.agreementId) openAgreementDetail(row.agreementId);
                  }}
                />
              ))}
            </ScrollView>
          </View>
        )}


      </RefreshableScrollView>
    </SafeAreaView>
  );
}

