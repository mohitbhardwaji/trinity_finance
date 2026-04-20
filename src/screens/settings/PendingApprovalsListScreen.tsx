import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { AppColors } from '../../theme/colors';
import { useSharedStyles, useTheme } from '../../theme';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { setAuthTokens } from '../../store/agreementsSlice';
import { searchPlatformUsersWithRefresh, type PlatformUserRow } from '../../auth/api';
import type { MainAppStackParamList } from '../../navigation/types';
import { useErrorToast } from '../../components/ErrorToastProvider';
import { buildAppRefreshControl } from '../../components/AppRefreshControl';
import { RefreshableFlatList } from '../../components/RefreshableScrollView';
import { initials } from '../../utils/currency';

type Nav = NativeStackNavigationProp<MainAppStackParamList, 'PendingApprovals'>;

const APPROVALS_PAGE_SIZE = 20;

function mergeUsersById(prev: PlatformUserRow[], incoming: PlatformUserRow[]): PlatformUserRow[] {
  const seen = new Set(prev.map(u => u.id));
  const out = [...prev];
  for (const u of incoming) {
    if (!seen.has(u.id)) {
      seen.add(u.id);
      out.push(u);
    }
  }
  return out;
}

function makePendingApprovalsListStyles(colors: AppColors) {
  return StyleSheet.create({
    hero: {
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 16,
      overflow: 'hidden',
      position: 'relative',
    },
    orb: {
      position: 'absolute',
      width: 120,
      height: 120,
      borderRadius: 60,
      opacity: 0.35,
    },
    orbTL: { top: -40, right: -20, backgroundColor: colors.primarySoft },
    orbBR: { bottom: -30, left: -40, backgroundColor: colors.pistaSoft },
    heroTitle: {
      fontSize: 22,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.4,
    },
    heroSub: {
      marginTop: 8,
      fontSize: 14,
      color: colors.mutedText,
      lineHeight: 20,
      fontWeight: '500',
      maxWidth: 360,
    },
    listContent: { paddingHorizontal: 20, paddingBottom: 32, flexGrow: 1 },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: colors.white,
      borderRadius: 16,
      padding: 14,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: colors.cardShadow,
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.06,
      shadowRadius: 10,
      elevation: 2,
    },
    cardPressed: { opacity: 0.97 },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
    },
    avatarFilled: { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder },
    avatarMuted: { backgroundColor: colors.surface, borderColor: colors.border },
    avatarText: { fontSize: 16, fontWeight: '800', color: colors.text },
    cardBody: { flex: 1, minWidth: 0 },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    cardName: { flex: 1, fontSize: 16, fontWeight: '800', color: colors.text },
    roleChip: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
    roleChipBorrower: { backgroundColor: colors.primarySoft },
    roleChipAdmin: { backgroundColor: colors.purpleSoft },
    roleChipText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.4 },
    roleChipTextBorrower: { color: colors.primary },
    roleChipTextAdmin: { color: colors.purple },
    cardPhone: { marginTop: 4, fontSize: 14, color: colors.mutedText, fontWeight: '600' },
    cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
    cardMetaText: { fontSize: 12, color: colors.mutedText, fontWeight: '600' },
    hintRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
    hintText: { fontSize: 12, color: colors.warningText, fontWeight: '600' },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
    loadingText: { marginTop: 12, fontSize: 14, color: colors.mutedText, fontWeight: '600' },
    empty: { paddingVertical: 48, alignItems: 'center', paddingHorizontal: 24 },
    emptyIcon: {
      width: 72,
      height: 72,
      borderRadius: 22,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 16,
    },
    emptyTitle: { fontSize: 17, fontWeight: '800', color: colors.text, marginBottom: 6 },
    emptySub: { fontSize: 14, color: colors.mutedText, textAlign: 'center', lineHeight: 20 },
    footerLoad: { paddingVertical: 20, alignItems: 'center' },
  });
}

type PendingApprovalsListStyles = ReturnType<typeof makePendingApprovalsListStyles>;

function formatJoined(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso || '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatPhoneDisplay(phone: string): string {
  const t = phone.replace(/\D/g, '');
  if (t.length === 10) return `+91 ${t}`;
  if (t.length === 12 && t.startsWith('91')) return `+${t.slice(0, 2)} ${t.slice(2)}`;
  if (phone.startsWith('+')) return phone;
  return phone;
}

function RoleChip({ role, styles }: { role: string; styles: PendingApprovalsListStyles }) {
  const r = role.toLowerCase();
  const isAdmin = r === 'admin';
  return (
    <View style={[styles.roleChip, isAdmin ? styles.roleChipAdmin : styles.roleChipBorrower]}>
      <Text style={[styles.roleChipText, isAdmin ? styles.roleChipTextAdmin : styles.roleChipTextBorrower]}>
        {r === 'admin' ? 'Admin' : 'Borrower'}
      </Text>
    </View>
  );
}

function UserCard({
  user,
  onPress,
  styles,
  colors,
}: {
  user: PlatformUserRow;
  onPress: () => void;
  styles: PendingApprovalsListStyles;
  colors: AppColors;
}) {
  const displayName = user.name?.trim() || 'Name pending';
  const sub = formatPhoneDisplay(user.phone);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
      accessibilityRole="button"
      accessibilityLabel={`${displayName}, ${sub}`}
    >
      <View style={[styles.avatar, user.name ? styles.avatarFilled : styles.avatarMuted]}>
        <Text style={styles.avatarText}>{initials(displayName)}</Text>
      </View>
      <View style={styles.cardBody}>
        <View style={styles.cardTop}>
          <Text style={styles.cardName} numberOfLines={1}>
            {displayName}
          </Text>
          <RoleChip role={user.role} styles={styles} />
        </View>
        <Text style={styles.cardPhone}>{sub}</Text>
        <View style={styles.cardMeta}>
          <Ionicons name="time-outline" size={14} color={colors.mutedText} />
          <Text style={styles.cardMetaText}>Joined {formatJoined(user.created_at)}</Text>
        </View>
        {!user.onboarding_completed ? (
          <View style={styles.hintRow}>
            <Ionicons name="alert-circle-outline" size={14} color={colors.warningText} />
            <Text style={styles.hintText}>Onboarding incomplete</Text>
          </View>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.mutedText} />
    </Pressable>
  );
}

export function PendingApprovalsListScreen() {
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const styles = useMemo(() => makePendingApprovalsListStyles(colors), [colors]);
  const navigation = useNavigation<Nav>();
  const dispatch = useAppDispatch();
  const { showErrorToast } = useErrorToast();
  const { auth } = useAppSelector(s => s);
  const [users, setUsers] = useState<PlatformUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [usersPage, setUsersPage] = useState(1);
  const [usersHasMore, setUsersHasMore] = useState(false);
  const [loadingMoreUsers, setLoadingMoreUsers] = useState(false);

  const fetchUsersPage = useCallback(
    async (pageNum: number, mode: 'replace' | 'append') => {
      if (!auth.accessToken || !auth.refreshToken) {
        if (mode === 'replace') {
          setUsers([]);
          setUsersPage(1);
          setUsersHasMore(false);
        }
        return;
      }
      const result = await searchPlatformUsersWithRefresh(
        { accessToken: auth.accessToken, refreshToken: auth.refreshToken },
        { page: pageNum, is_verified: false },
      );
      dispatch(
        setAuthTokens({
          accessToken: result.session.accessToken,
          refreshToken: result.session.refreshToken,
        }),
      );
      const rows = result.users.filter(u => !u.is_verified);
      setUsers(prev => (mode === 'replace' ? rows : mergeUsersById(prev, rows)));
      setUsersPage(pageNum);
      setUsersHasMore(rows.length >= APPROVALS_PAGE_SIZE);
    },
    [auth.accessToken, auth.refreshToken, dispatch],
  );

  const load = useCallback(async () => {
    if (!auth.accessToken || !auth.refreshToken) {
      setUsers([]);
      setUsersPage(1);
      setUsersHasMore(false);
      return;
    }
    try {
      await fetchUsersPage(1, 'replace');
    } catch (e) {
      setUsers([]);
      setUsersPage(1);
      setUsersHasMore(false);
      showErrorToast(e instanceof Error ? e.message : 'Unable to load pending users');
    }
  }, [auth.accessToken, auth.refreshToken, fetchUsersPage, showErrorToast]);

  const loadMoreUsers = useCallback(async () => {
    if (!usersHasMore || loadingMoreUsers || loading || !auth.accessToken || !auth.refreshToken) return;
    setLoadingMoreUsers(true);
    try {
      await fetchUsersPage(usersPage + 1, 'append');
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Unable to load more');
    } finally {
      setLoadingMoreUsers(false);
    }
  }, [
    auth.accessToken,
    auth.refreshToken,
    fetchUsersPage,
    loading,
    loadingMoreUsers,
    usersHasMore,
    usersPage,
    showErrorToast,
  ]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const run = async () => {
        if (!auth.accessToken || !auth.refreshToken) {
          if (!cancelled) {
            setUsers([]);
            setLoading(false);
          }
          return;
        }
        if (!cancelled) setLoading(true);
        try {
          await load();
        } finally {
          if (!cancelled) setLoading(false);
        }
      };
      void run();
      return () => {
        cancelled = true;
      };
    }, [auth.accessToken, auth.refreshToken, load]),
  );

  const onRefresh = useCallback(async () => {
    if (!auth.accessToken || !auth.refreshToken) return;
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  }, [auth.accessToken, auth.refreshToken, load]);

  const openUser = (user: PlatformUserRow) => {
    navigation.navigate('PendingUserDetail', { user });
  };

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <View style={styles.hero}>
        <View style={[styles.orb, styles.orbTL]} />
        <View style={[styles.orb, styles.orbBR]} />
        <Text style={styles.heroTitle}>Pending approvals</Text>
        <Text style={styles.heroSub}>
          Users who signed up but are not verified yet. Open a profile to review details and verify.
        </Text>
      </View>

      {loading && users.length === 0 ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading queue…</Text>
        </View>
      ) : (
        <RefreshableFlatList
          data={users}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
          onEndReachedThreshold={0.35}
          onEndReached={() => void loadMoreUsers()}
          ListFooterComponent={
            loadingMoreUsers ? (
              <View style={styles.footerLoad}>
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : null
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Ionicons name="checkmark-done-outline" size={36} color={colors.mutedText} />
              </View>
              <Text style={styles.emptyTitle}>No pending users</Text>
              <Text style={styles.emptySub}>Everyone in the queue is verified, or the list is empty.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <UserCard user={item} onPress={() => openUser(item)} styles={styles} colors={colors} />
          )}
        />
      )}
    </SafeAreaView>
  );
}
