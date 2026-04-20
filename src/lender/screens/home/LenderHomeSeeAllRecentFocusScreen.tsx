import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { HomeSeeAllHeader } from '../../components/home/HomeSeeAllHeader';
import type { AppColors } from '../../../theme/colors';
import { useTheme } from '../../../theme';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { formatCompactInr } from '../../../utils/currency';
import { getFocusWithRefresh, type FocusApiRow } from '../../../auth/api';
import { setAuthTokens } from '../../../store/agreementsSlice';
import { useErrorToast } from '../../../components/ErrorToastProvider';
import { buildAppRefreshControl } from '../../../components/AppRefreshControl';
import { RefreshableFlatList } from '../../../components/RefreshableScrollView';

const PAGE_SIZE = 10;

function formatLoanTypeLabel(loanType: string): string {
  const map: Record<string, string> = {
    interest_periodic: 'Interest · periodic',
    interest_first: 'Interest · first',
    profit_sharing: 'Profit sharing',
  };
  return map[loanType] ?? loanType.replace(/_/g, ' ');
}

function formatDueLabel(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function statusPresentation(
  status: string,
  colors: AppColors,
): { label: string; bg: string; fg: string; accent: string } {
  const s = status.toLowerCase();
  if (s === 'overdue') {
    return { label: 'Overdue', bg: colors.dangerSoft, fg: colors.danger, accent: colors.danger };
  }
  if (s === 'partial') {
    return { label: 'Partial', bg: colors.primarySoft, fg: colors.valueHighlight, accent: colors.primary };
  }
  return { label: 'Pending', bg: colors.pendingSoft, fg: colors.warningText, accent: colors.warningText };
}

function loanTypeIcon(loanType: string): keyof typeof Ionicons.glyphMap {
  if (loanType === 'profit_sharing') return 'trending-up';
  if (loanType === 'interest_first') return 'layers-outline';
  return 'calendar-outline';
}

type RecentFocusStyles = ReturnType<typeof makeRecentFocusStyles>;

function FocusListRow({
  item,
  onPress,
  styles,
  colors,
}: {
  item: FocusApiRow;
  onPress: () => void;
  styles: RecentFocusStyles;
  colors: AppColors;
}) {
  const st = statusPresentation(item.status, colors);
  const due = formatDueLabel(item.due_date);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      accessibilityRole="button"
      accessibilityLabel={`Open agreement ${item.loan_name}`}
    >
      <View style={[styles.accentBar, { backgroundColor: st.accent }]} />
      <View style={styles.cardInner}>
        <View style={styles.cardTop}>
          <View style={[styles.typeIconWrap, { borderColor: `${st.accent}33` }]}>
            <Ionicons name={loanTypeIcon(item.loan_type)} size={20} color={st.accent} />
          </View>
          <View style={styles.cardTopText}>
            <Text style={styles.loanTitle} numberOfLines={2}>
              {item.loan_name}
            </Text>
            <Text style={styles.borrowerLine} numberOfLines={1}>
              {item.borrower_name}
              <Text style={styles.dot}> · </Text>
              <Text style={styles.loanTypeMuted}>{formatLoanTypeLabel(item.loan_type)}</Text>
            </Text>
          </View>
          <View style={styles.amountCol}>
            <Text style={styles.amount}>{formatCompactInr(item.upcoming_installment_amount)}</Text>
            <Text style={styles.amountCaption}>Next due</Text>
          </View>
        </View>

        <View style={styles.cardFooter}>
          <View style={[styles.statusPill, { backgroundColor: st.bg }]}>
            <Text style={[styles.statusPillText, { color: st.fg }]}>{st.label}</Text>
          </View>
          <View style={styles.dueRow}>
            <Ionicons name="calendar-outline" size={14} color={colors.mutedText} />
            <Text style={styles.dueText}>{due}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.mutedText} style={styles.chevron} />
        </View>
      </View>
    </Pressable>
  );
}

export function LenderHomeSeeAllRecentFocusScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeRecentFocusStyles(colors), [colors]);
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const { showErrorToast } = useErrorToast();
  const { auth } = useAppSelector(s => s);
  const parentNav = () => navigation.getParent() as { navigate: (n: string, p?: object) => void } | undefined;

  const [items, setItems] = useState<FocusApiRow[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const fetchPage = useCallback(
    async (nextPage: number, mode: 'replace' | 'append') => {
      if (!auth.accessToken || !auth.refreshToken) {
        setItems([]);
        setHasMore(false);
        return;
      }
      const result = await getFocusWithRefresh(
        { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
        { page: nextPage, limit: PAGE_SIZE },
      );
      dispatch(setAuthTokens({ accessToken: result.session.accessToken, refreshToken: result.session.refreshToken }));
      const rows = result.rows;
      if (mode === 'replace') {
        setItems(rows);
      } else {
        setItems(prev => {
          const seen = new Set(prev.map(r => r.loan_id));
          const merged = [...prev];
          for (const r of rows) {
            if (!seen.has(r.loan_id)) {
              seen.add(r.loan_id);
              merged.push(r);
            }
          }
          return merged;
        });
      }
      setHasMore(rows.length >= PAGE_SIZE);
      setPage(nextPage);
    },
    [auth.accessToken, auth.refreshToken, dispatch],
  );

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      if (!auth.accessToken || !auth.refreshToken) {
        if (mounted) {
          setItems([]);
          setLoading(false);
          setHasMore(false);
        }
        return;
      }
      if (mounted) setLoading(true);
      try {
        await fetchPage(1, 'replace');
      } catch (e) {
        if (mounted) {
          setItems([]);
          setHasMore(false);
          showErrorToast(e instanceof Error ? e.message : 'Unable to load focus list');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void run();
    return () => {
      mounted = false;
    };
  }, [auth.accessToken, auth.refreshToken, fetchPage, showErrorToast]);

  const onRefresh = useCallback(async () => {
    if (!auth.accessToken || !auth.refreshToken) return;
    setRefreshing(true);
    try {
      await fetchPage(1, 'replace');
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Refresh failed');
    } finally {
      setRefreshing(false);
    }
  }, [auth.accessToken, auth.refreshToken, fetchPage, showErrorToast]);

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore || loading || refreshing) return;
    setLoadingMore(true);
    try {
      await fetchPage(page + 1, 'append');
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Could not load more');
    } finally {
      setLoadingMore(false);
    }
  }, [fetchPage, hasMore, loading, loadingMore, page, refreshing, showErrorToast]);

  const openAgreement = (agreementId: string) => {
    parentNav()?.navigate('LenderAgreements', { screen: 'AgreementDetail', params: { agreementId } });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <RefreshableFlatList
        data={items}
        keyExtractor={(row, index) => `${row.loan_id}-${index}`}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
        onEndReached={loadMore}
        onEndReachedThreshold={0.35}
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <HomeSeeAllHeader title="Recent focus" />
            <Text style={styles.lead}>
              Agreements with an upcoming instalment, sorted for quick follow-up.
            </Text>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color={colors.primary} />
            </View>
          ) : (
            <View style={styles.emptyWrap}>
              <View style={styles.emptyIcon}>
                <Ionicons name="checkmark-done-outline" size={32} color={colors.mutedText} />
              </View>
              <Text style={styles.emptyTitle}>{"You're all caught up"}</Text>
              <Text style={styles.emptySub}>No loans in focus right now.</Text>
            </View>
          )
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footerLoader}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <FocusListRow
            item={item}
            styles={styles}
            colors={colors}
            onPress={() => openAgreement(item.loan_id)}
          />
        )}
      />
    </SafeAreaView>
  );
}

function makeRecentFocusStyles(colors: AppColors) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.surface },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 32,
    flexGrow: 1,
  },
  headerBlock: { marginBottom: 8 },
  lead: {
    fontSize: 14,
    color: colors.mutedText,
    lineHeight: 20,
    marginTop: 4,
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  cardPressed: { opacity: 0.97 },
  accentBar: { width: 4 },
  cardInner: { flex: 1, paddingVertical: 14, paddingHorizontal: 14, paddingLeft: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  typeIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: colors.cardInnerTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTopText: { flex: 1, minWidth: 0 },
  loanTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.3,
    lineHeight: 22,
  },
  borrowerLine: { marginTop: 4, fontSize: 13, color: colors.text, fontWeight: '600' },
  dot: { color: colors.mutedText, fontWeight: '500' },
  loanTypeMuted: { color: colors.mutedText, fontWeight: '500' },
  amountCol: { alignItems: 'flex-end' },
  amount: { fontSize: 16, fontWeight: '900', color: colors.text, letterSpacing: -0.4 },
  amountCaption: { marginTop: 2, fontSize: 11, fontWeight: '700', color: colors.mutedText, textTransform: 'uppercase' },
  cardFooter: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusPillText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.3 },
  dueRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 10 },
  dueText: { fontSize: 13, color: colors.mutedText, fontWeight: '600' },
  chevron: { marginLeft: 4 },
  centered: { paddingVertical: 48, alignItems: 'center', justifyContent: 'center' },
  footerLoader: { paddingVertical: 16, alignItems: 'center' },
  emptyWrap: { paddingVertical: 48, paddingHorizontal: 24, alignItems: 'center' },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: 6 },
  emptySub: { fontSize: 14, color: colors.mutedText, textAlign: 'center', lineHeight: 20 },
  });
}
