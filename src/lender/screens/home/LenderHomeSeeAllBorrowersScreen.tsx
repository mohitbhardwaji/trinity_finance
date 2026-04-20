import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { HomeSeeAllHeader } from '../../components/home/HomeSeeAllHeader';
import type { AppColors } from '../../../theme/colors';
import { useTheme } from '../../../theme';
import { setAuthTokens } from '../../../store/agreementsSlice';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { initials } from '../../../utils/currency';
import { searchBorrowersWithRefresh } from '../../../auth/api';
import { useErrorToast } from '../../../components/ErrorToastProvider';
import { buildAppRefreshControl } from '../../../components/AppRefreshControl';
import { RefreshableScrollView } from '../../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../../hooks/usePullToRefresh';
import { SkeletonBlock } from '../../../components/SkeletonBlock';
import { isScrollNearBottom } from '../../../utils/scrollPagination';

const AVATAR_RING = ['#7C3AED', '#0D9488', '#3D5AFE', '#0EA5E9', '#059669', '#C026D3'] as const;

const BORROWERS_PAGE_SIZE = 20;

function mergeBorrowersById(prev: Array<{ id: string; name: string }>, incoming: Array<{ id: string; name: string }>) {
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

export function LenderHomeSeeAllBorrowersScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeLenderHomeSeeAllBorrowersStyles(colors), [colors]);
  const dispatch = useAppDispatch();
  const navigation = useNavigation();
  const { auth } = useAppSelector(s => s);
  const { showErrorToast } = useErrorToast();
  const parentNav = () => navigation.getParent() as { navigate: (n: string, p?: object) => void } | undefined;
  const [borrowers, setBorrowers] = useState<Array<{ id: string; name: string }>>([]);
  const [loadingBorrowers, setLoadingBorrowers] = useState(false);
  const [borrowersPage, setBorrowersPage] = useState(1);
  const [borrowersHasMore, setBorrowersHasMore] = useState(false);
  const [loadingMoreBorrowers, setLoadingMoreBorrowers] = useState(false);

  const loadBorrowers = useCallback(
    async (opts?: { showSkeleton?: boolean }) => {
      const showSkeleton = opts?.showSkeleton ?? false;
      if (!auth.accessToken || !auth.refreshToken) {
        setBorrowers([]);
        setBorrowersPage(1);
        setBorrowersHasMore(false);
        return;
      }
      if (showSkeleton) setLoadingBorrowers(true);
      try {
        const result = await searchBorrowersWithRefresh(
          {
            accessToken: auth.accessToken,
            refreshToken: auth.refreshToken,
          },
          { page: 1 },
        );
        dispatch(
          setAuthTokens({
            accessToken: result.session.accessToken,
            refreshToken: result.session.refreshToken,
          }),
        );
        setBorrowers(result.borrowers.map(b => ({ id: b.id, name: b.name })));
        setBorrowersPage(1);
        setBorrowersHasMore(result.borrowers.length >= BORROWERS_PAGE_SIZE);
      } catch (e) {
        setBorrowers([]);
        setBorrowersPage(1);
        setBorrowersHasMore(false);
        showErrorToast(e instanceof Error ? e.message : 'Unable to load borrowers');
      } finally {
        if (showSkeleton) setLoadingBorrowers(false);
      }
    },
    [auth.accessToken, auth.refreshToken, dispatch, showErrorToast],
  );

  const loadMoreBorrowers = useCallback(async () => {
    if (!borrowersHasMore || loadingBorrowers || loadingMoreBorrowers || !auth.accessToken || !auth.refreshToken) {
      return;
    }
    const nextPage = borrowersPage + 1;
    setLoadingMoreBorrowers(true);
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
      const mapped = result.borrowers.map(b => ({ id: b.id, name: b.name }));
      setBorrowers(prev => mergeBorrowersById(prev, mapped));
      setBorrowersPage(nextPage);
      setBorrowersHasMore(result.borrowers.length >= BORROWERS_PAGE_SIZE);
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Unable to load more borrowers');
    } finally {
      setLoadingMoreBorrowers(false);
    }
  }, [
    auth.accessToken,
    auth.refreshToken,
    borrowersHasMore,
    borrowersPage,
    dispatch,
    loadingBorrowers,
    loadingMoreBorrowers,
    showErrorToast,
  ]);

  useEffect(() => {
    void loadBorrowers({ showSkeleton: true });
  }, [loadBorrowers]);

  const { refreshing, onRefresh } = usePullToRefresh(() => loadBorrowers({ showSkeleton: false }));

  const openBorrower = (borrowerId: string, borrowerName: string) => {
    parentNav()?.navigate('LenderBorrowers', { screen: 'BorrowerDashboard', params: { borrowerId, borrowerName } });
  };

  const openCreate = () => {
    parentNav()?.navigate('LenderBorrowers', { screen: 'CreateBorrower' });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <RefreshableScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={e => {
          if (isScrollNearBottom(e)) void loadMoreBorrowers();
        }}
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
      >
        <HomeSeeAllHeader title="Your borrowers" />
        <Text style={styles.sub}>Tap a borrower to open their dashboard — same layout as on home.</Text>

        <View style={styles.gridWrap}>
          <View style={styles.gridItem}>
            <Pressable style={styles.addCircle} onPress={openCreate} accessibilityRole="button" accessibilityLabel="Add borrower">
              <Ionicons name="add" size={28} color={colors.white} />
            </Pressable>
            <Text style={styles.addLabel}>Add</Text>
          </View>
          {loadingBorrowers
            ? [0, 1, 2, 3, 4].map(i => (
                <View key={`borrower-skeleton-${i}`} style={styles.gridItem}>
                  <SkeletonBlock style={styles.avatar} />
                  <SkeletonBlock style={styles.nameSkeleton} />
                </View>
              ))
            : null}
          {borrowers.map((b, i) => (
            <Pressable
              key={b.id}
              style={styles.gridItem}
              onPress={() => openBorrower(b.id, b.name)}
              accessibilityRole="button"
              accessibilityLabel={b.name}
            >
              <View style={[styles.avatar, { borderColor: AVATAR_RING[i % AVATAR_RING.length] }]}>
                <Text style={styles.avatarText}>{initials(b.name)}</Text>
              </View>
              <Text style={styles.name} numberOfLines={2}>
                {b.name}
              </Text>
            </Pressable>
          ))}
        </View>

        {borrowers.length === 0 && !loadingBorrowers ? (
          <Text style={styles.empty}>No borrowers yet. Create an agreement to add someone here.</Text>
        ) : null}
        {loadingMoreBorrowers ? (
          <View style={styles.footerLoad}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : null}
      </RefreshableScrollView>
    </SafeAreaView>
  );
}

function makeLenderHomeSeeAllBorrowersStyles(colors: AppColors) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingBottom: 32 },
  sub: { fontSize: 13, color: colors.mutedText, lineHeight: 19, marginBottom: 16 },
  addCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addLabel: { marginTop: 8, fontSize: 12, fontWeight: '700', color: colors.text, textAlign: 'center' },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -8,
  },
  gridItem: {
    width: '33.33%',
    paddingHorizontal: 8,
    marginBottom: 20,
    alignItems: 'center',
  },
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
  name: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
    maxWidth: 100,
  },
  nameSkeleton: { width: 54, height: 11, borderRadius: 8, marginTop: 10 },
  empty: { fontSize: 14, color: colors.mutedText, textAlign: 'center', marginTop: 24 },
  footerLoad: { paddingVertical: 20, alignItems: 'center' },
  });
}
