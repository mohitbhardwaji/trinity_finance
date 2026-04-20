import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { AppColors } from '../../theme/colors';
import { useSharedStyles, useTheme } from '../../theme';
import { buildAppRefreshControl } from '../../components/AppRefreshControl';
import { RefreshableFlatList } from '../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { getUserNotificationsWithRefresh, type UserNotificationItem } from '../../auth/api';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { setAuthTokens } from '../../store/agreementsSlice';
import { useErrorToast } from '../../components/ErrorToastProvider';

const PAGE_LIMIT = 10;

function makeLocalStyles(colors: AppColors) {
  return StyleSheet.create({
    empty: {
      flexGrow: 1,
      padding: 28,
      justifyContent: 'center',
      alignItems: 'center',
      gap: 12,
    },
    listContent: {
      paddingHorizontal: 16,
      paddingBottom: 24,
      flexGrow: 1,
    },
    hero: {
      marginHorizontal: 4,
      marginBottom: 12,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
      backgroundColor: colors.primarySoft,
      padding: 16,
      shadowColor: colors.cardShadow,
      shadowOpacity: 0.08,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 2,
    },
    heroTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
    heroSub: { marginTop: 6, fontSize: 13, lineHeight: 19, color: colors.mutedText },
    iconCircle: {
      width: 88,
      height: 88,
      borderRadius: 44,
      backgroundColor: colors.surface,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 8,
    },
    title: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.text,
      textAlign: 'center',
    },
    sub: {
      fontSize: 14,
      color: colors.mutedText,
      lineHeight: 21,
      textAlign: 'center',
      maxWidth: 320,
    },
    card: {
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.white,
      paddingVertical: 14,
      paddingHorizontal: 14,
      shadowColor: colors.cardShadow,
      shadowOpacity: 0.09,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 3,
      marginBottom: 10,
    },
    cardPressed: { opacity: 0.96, transform: [{ scale: 0.997 }] },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    iconTile: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primarySoft,
      borderWidth: 1,
      borderColor: colors.primaryBorder,
    },
    cardTitle: { flex: 1, fontSize: 15, fontWeight: '800', color: colors.text },
    cardBody: { marginTop: 10, fontSize: 13, lineHeight: 20, color: colors.text },
    cardTime: { marginTop: 10, fontSize: 11, color: colors.mutedText, fontWeight: '600' },
    footerLoad: { paddingVertical: 14, alignItems: 'center' },
  });
}

export function NotificationsScreen() {
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const styles = useMemo(() => makeLocalStyles(colors), [colors]);
  const dispatch = useAppDispatch();
  const { showErrorToast } = useErrorToast();
  const { auth, currentUserId } = useAppSelector(s => s);
  const [rows, setRows] = useState<UserNotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [total, setTotal] = useState(0);

  const loadPage = useCallback(
    async (mode: 'replace' | 'append', appendOffset?: number) => {
      const userId = currentUserId?.trim();
      if (!auth.accessToken || !auth.refreshToken || !userId) {
        setRows([]);
        setTotal(0);
        setOffset(0);
        setLoading(false);
        return;
      }
      const nextOffset = mode === 'append' ? appendOffset ?? 0 : 0;
      if (mode === 'replace') setLoading(true);
      else setLoadingMore(true);
      try {
        const result = await getUserNotificationsWithRefresh(
          { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
          { user_id: userId, limit: PAGE_LIMIT, offset: nextOffset },
        );
        dispatch(
          setAuthTokens({
            accessToken: result.session.accessToken,
            refreshToken: result.session.refreshToken,
          }),
        );
        const incoming = result.data.notifications;
        setRows(prev => (mode === 'append' ? [...prev, ...incoming] : incoming));
        setTotal(result.data.total);
        setOffset(nextOffset + incoming.length);
      } catch (e) {
        if (mode === 'replace') setRows([]);
        showErrorToast(e instanceof Error ? e.message : 'Unable to load notifications');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [auth.accessToken, auth.refreshToken, currentUserId, dispatch, showErrorToast],
  );

  useEffect(() => {
    void loadPage('replace');
  }, [loadPage]);

  const onPullRefresh = useCallback(async () => {
    await loadPage('replace');
  }, [loadPage]);

  const { refreshing, onRefresh } = usePullToRefresh(onPullRefresh);
  const hasMore = rows.length < total;

  const onEndReached = useCallback(() => {
    if (loading || loadingMore || refreshing || !hasMore) return;
    void loadPage('append', offset);
  }, [hasMore, loadPage, loading, loadingMore, offset, refreshing]);

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <RefreshableFlatList
        style={[sharedStyles.screen, { flex: 1 }]}
        contentContainerStyle={rows.length === 0 && !loading ? styles.empty : styles.listContent}
        data={rows}
        keyExtractor={item => item.id}
        onEndReachedThreshold={0.35}
        onEndReached={onEndReached}
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
        ListHeaderComponent={
          <View style={styles.hero}>
            <Text style={styles.heroTitle}>Notifications</Text>
            <Text style={styles.heroSub}>Payment updates, verification events, and agreement alerts.</Text>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.empty}>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.sub}>Loading notifications…</Text>
            </View>
          ) : (
            <View style={styles.empty}>
              <View style={styles.iconCircle}>
                <Ionicons name="notifications-outline" size={40} color={colors.mutedText} />
              </View>
              <Text style={styles.title}>No notifications yet</Text>
              <Text style={styles.sub}>You will see payment and agreement updates here.</Text>
            </View>
          )
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footerLoad}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <Pressable style={({ pressed }) => [styles.card, pressed && styles.cardPressed]} accessibilityRole="button">
            <View style={styles.cardTop}>
              <View style={styles.iconTile}>
                <Ionicons name="notifications" size={18} color={colors.primary} />
              </View>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {item.title || 'Notification'}
              </Text>
            </View>
            <Text style={styles.cardBody}>{item.body || '—'}</Text>
            <Text style={styles.cardTime}>{item.created_at_readable || 'Just now'}</Text>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}
