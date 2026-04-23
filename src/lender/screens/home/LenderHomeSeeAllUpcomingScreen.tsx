import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { HomeSeeAllHeader } from '../../components/home/HomeSeeAllHeader';
import { UpcomingPaymentRow } from '../../components/home/UpcomingPaymentRow';
import type { AppColors } from '../../../theme/colors';
import { useTheme } from '../../../theme';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { setAuthTokens } from '../../../store/agreementsSlice';
import { getUpcomingPaymentsWithRefresh } from '../../../auth/api';
import {
  lenderAgreementsForCurrentUser,
  makeBorrowerNameResolverFromAgreements,
  mapUpcomingPaymentApiRow,
  type UpcomingPayRow,
} from '../../utils/lenderHomeLists';
import { useErrorToast } from '../../../components/ErrorToastProvider';
import { buildAppRefreshControl } from '../../../components/AppRefreshControl';
import { RefreshableFlatList } from '../../../components/RefreshableScrollView';

const PAGE_SIZE = 10;

export function LenderHomeSeeAllUpcomingScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeLenderHomeSeeAllUpcomingStyles(colors), [colors]);
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const { auth, agreements, currentUserId } = useAppSelector(s => s);
  const resolveBorrower = useMemo(
    () =>
      makeBorrowerNameResolverFromAgreements(lenderAgreementsForCurrentUser(agreements, currentUserId)),
    [agreements, currentUserId],
  );
  const { showErrorToast } = useErrorToast();
  const parentNav = () => navigation.getParent() as { navigate: (n: string, p?: object) => void } | undefined;

  const [rows, setRows] = useState<UpcomingPayRow[]>([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const fetchPage = useCallback(
    async (pageNum: number, mode: 'replace' | 'append') => {
      if (!auth.accessToken || !auth.refreshToken) {
        if (mode === 'replace') {
          setRows([]);
          setHasNext(false);
        }
        return;
      }
      const result = await getUpcomingPaymentsWithRefresh(
        { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
        { page: pageNum, limit: PAGE_SIZE },
      );
      dispatch(
        setAuthTokens({
          accessToken: result.session.accessToken,
          refreshToken: result.session.refreshToken,
        }),
      );
      const mapped = result.data.map(r =>
        mapUpcomingPaymentApiRow(r, { resolveBorrowerByLoanId: resolveBorrower }),
      );
      setRows(prev => (mode === 'append' ? [...prev, ...mapped] : mapped));
      setHasNext(Boolean(result.pagination?.has_next));
      setPage(pageNum);
    },
    [auth.accessToken, auth.refreshToken, dispatch, resolveBorrower],
  );

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      if (!auth.accessToken || !auth.refreshToken) {
        if (mounted) {
          setRows([]);
          setLoading(false);
        }
        return;
      }
      if (mounted) setLoading(true);
      try {
        const result = await getUpcomingPaymentsWithRefresh(
          { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
          { page: 1, limit: PAGE_SIZE },
        );
        if (!mounted) return;
        dispatch(
          setAuthTokens({
            accessToken: result.session.accessToken,
            refreshToken: result.session.refreshToken,
          }),
        );
        setRows(
          result.data.map(r => mapUpcomingPaymentApiRow(r, { resolveBorrowerByLoanId: resolveBorrower })),
        );
        setHasNext(Boolean(result.pagination?.has_next));
        setPage(1);
      } catch (e) {
        if (mounted) {
          setRows([]);
          showErrorToast(e instanceof Error ? e.message : 'Unable to load upcoming payments');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void run();
    return () => {
      mounted = false;
    };
  }, [auth.accessToken, auth.refreshToken, dispatch, resolveBorrower, showErrorToast]);

  const onRefresh = useCallback(async () => {
    if (!auth.accessToken || !auth.refreshToken) return;
    setRefreshing(true);
    try {
      await fetchPage(1, 'replace');
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Unable to refresh');
    } finally {
      setRefreshing(false);
    }
  }, [auth.accessToken, auth.refreshToken, fetchPage, showErrorToast]);

  const loadMore = useCallback(async () => {
    if (!hasNext || loadingMore || loading || !auth.accessToken) return;
    setLoadingMore(true);
    try {
      await fetchPage(page + 1, 'append');
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Unable to load more');
    } finally {
      setLoadingMore(false);
    }
  }, [auth.accessToken, fetchPage, hasNext, loading, loadingMore, page, showErrorToast]);

  const openAgreement = (agreementId: string) => {
    if (!agreementId) return;
    parentNav()?.navigate('LenderAgreements', { screen: 'AgreementDetail', params: { agreementId } });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <RefreshableFlatList
        data={rows}
        keyExtractor={(item, index) => `${item.paymentId}-${index}`}
        contentContainerStyle={styles.listContent}
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh: () => void onRefresh() })}
        onEndReachedThreshold={0.35}
        onEndReached={() => void loadMore()}
        ListHeaderComponent={
          <>
            <HomeSeeAllHeader title="Upcoming payments" />
            <Text style={styles.sub}>
              Scheduled instalments from your portfolio. Tap a row to open the loan.
            </Text>
          </>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.centerPad}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.empty}>Loading…</Text>
            </View>
          ) : (
            <Text style={styles.empty}>No upcoming instalments in this view.</Text>
          )
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footerLoad}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : null
        }
        renderItem={({ item, index }) => (
          <UpcomingPaymentRow
            row={item}
            index={index}
            featured={index === 0}
            onPress={() => openAgreement(item.agreementId)}
          />
        )}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        showsVerticalScrollIndicator={false}
      />
    </SafeAreaView>
  );
}

function makeLenderHomeSeeAllUpcomingStyles(colors: AppColors) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    listContent: { paddingHorizontal: 20, paddingBottom: 32 },
    sub: { fontSize: 13, color: colors.mutedText, lineHeight: 19, marginBottom: 12 },
    empty: { fontSize: 14, color: colors.mutedText, textAlign: 'center', marginTop: 24 },
    centerPad: { paddingVertical: 40, alignItems: 'center', gap: 12 },
    footerLoad: { paddingVertical: 20, alignItems: 'center' },
  });
}
