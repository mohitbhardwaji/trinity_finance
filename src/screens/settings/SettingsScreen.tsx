import React, { useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { TabScreenHeader } from '../../components/navigation/AppChromeHeader';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { logout, setAuthProfileStatus, setAuthTokens } from '../../store/agreementsSlice';
import { getUserWithRefresh } from '../../auth/api';
import { mapUserProfileToAuthStatus } from '../../auth/mapUserProfileToAuthStatus';
import { useErrorToast } from '../../components/ErrorToastProvider';
import { buildAppRefreshControl } from '../../components/AppRefreshControl';
import { RefreshableScrollView } from '../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import type { AppColors } from '../../theme/colors';
import { useSharedStyles, useTheme } from '../../theme';
import type { MainAppStackParamList } from '../../navigation/types';

type AppStackNav = NativeStackNavigationProp<MainAppStackParamList>;

export function SettingsScreen({ borrowerTabLayout }: { borrowerTabLayout?: boolean } = {}) {
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const styles = useMemo(() => makeSettingsScreenStyles(colors), [colors]);

  // const themeOptions: { key: ThemePreference; label: string }[] = [
  //   { key: 'system', label: 'System' },
  //   { key: 'light', label: 'Light' },
  //   { key: 'dark', label: 'Dark' },
  // ];
  const rawNav = useNavigation();
  const navigation = rawNav as unknown as AppStackNav;
  const dispatch = useAppDispatch();
  const { auth } = useAppSelector(s => s);
  const { showErrorToast } = useErrorToast();
  const showPendingApprovals = auth.persona === 'Lender';

  const syncProfile = useCallback(async () => {
    const accessToken = auth.accessToken;
    const refreshToken = auth.refreshToken;
    if (!accessToken || !refreshToken) return;
    try {
      const result = await getUserWithRefresh({ accessToken, refreshToken });
      dispatch(
        setAuthTokens({
          accessToken: result.session.accessToken,
          refreshToken: result.session.refreshToken,
        }),
      );
      dispatch(setAuthProfileStatus(mapUserProfileToAuthStatus(result.profile)));
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Could not refresh profile');
    }
  }, [auth.accessToken, auth.refreshToken, dispatch, showErrorToast]);

  const { refreshing, onRefresh } = usePullToRefresh(syncProfile);

  function SectionTitle({ children }: { children: string }) {
    return <Text style={styles.sectionTitle}>{children}</Text>;
  }

  function Row({
    icon,
    label,
    onPress,
    danger,
    showChevron = true,
  }: {
    icon: React.ComponentProps<typeof Ionicons>['name'];
    label: string;
    onPress: () => void;
    danger?: boolean;
    showChevron?: boolean;
  }) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <View style={[styles.rowIconWrap, danger && styles.rowIconDanger]}>
          <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.primary} />
        </View>
        <Text style={[styles.rowLabel, danger && styles.rowLabelDanger]}>{label}</Text>
        {showChevron ? <Ionicons name="chevron-forward" size={18} color={colors.mutedText} /> : null}
      </Pressable>
    );
  }

  const body = (
    <>
      <SectionTitle>Account</SectionTitle>
        <View style={styles.card}>
          <Row
            icon="person-circle-outline"
            label="Account"
            onPress={() => navigation.navigate('Account')}
          />
          {showPendingApprovals ? (
            <>
              <View style={styles.divider} />
              <Row
                icon="people-outline"
                label="Pending approvals"
                onPress={() => navigation.navigate('PendingApprovals')}
              />
            </>
          ) : null}
        </View>

        <SectionTitle>Support</SectionTitle>
        <View style={styles.card}>
          <Row
            icon="help-circle-outline"
            label="Help & support"
            onPress={() => navigation.navigate('Help')}
          />
        </View>

        {/* Dark mode toggle disabled — app is light-only for now.
        <SectionTitle>Appearance</SectionTitle>
        <View style={styles.card}>
          <View style={styles.themeBlock}>
            <View style={styles.themeHeaderRow}>
              <View style={styles.rowIconWrap}>
                <Ionicons name="moon-outline" size={20} color={colors.primary} />
              </View>
              <View style={styles.themeHeaderText}>
                <Text style={styles.themeTitle}>Color theme</Text>
                <Text style={styles.themeSubtitle}>Override device setting or match it automatically.</Text>
              </View>
            </View>
            <View style={styles.themeChips}>
              {themeOptions.map(({ key, label }) => {
                const selected = themePreference === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setThemePreference(key)}
                    style={({ pressed }) => [
                      styles.themeChip,
                      selected && styles.themeChipSelected,
                      pressed && styles.themeChipPressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`${label} theme`}
                    accessibilityState={{ selected }}
                  >
                    <Text style={[styles.themeChipLabel, selected && styles.themeChipLabelSelected]}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
        */}

        <SectionTitle>App</SectionTitle>
        <View style={styles.card}>
          <Row
            icon="notifications-outline"
            label="Notifications"
            onPress={() => navigation.navigate('Notifications')}
          />
          <View style={styles.divider} />
          <Row
            icon="document-text-outline"
            label="Terms & conditions"
            onPress={() => navigation.navigate('Legal', { kind: 'terms' })}
          />
          <View style={styles.divider} />
          <Row
            icon="shield-checkmark-outline"
            label="Privacy policy"
            onPress={() => navigation.navigate('Legal', { kind: 'privacy' })}
          />
        </View>

        <View style={styles.card}>
          <Row
            icon="log-out-outline"
            label="Log out"
            onPress={() => dispatch(logout())}
            danger
            showChevron={false}
          />
        </View>
    </>
  );

  if (borrowerTabLayout) {
    return (
      <SafeAreaView style={sharedStyles.screen} edges={['top', 'left', 'right', 'bottom']}>
        <RefreshableScrollView
          style={sharedStyles.screen}
          contentContainerStyle={[sharedStyles.listContent, styles.tabContent]}
          showsVerticalScrollIndicator={false}
          refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
        >
          <TabScreenHeader title="Settings" variant="borrower" />
          {body}
        </RefreshableScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <RefreshableScrollView
        style={sharedStyles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
      >
        {body}
      </RefreshableScrollView>
    </SafeAreaView>
  );
}

function makeSettingsScreenStyles(colors: AppColors) {
  return StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 8,
  },
  tabContent: {
    paddingBottom: 32,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 8,
    marginBottom: 4,
    marginLeft: 4,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  rowPressed: {
    backgroundColor: colors.surface,
  },
  rowIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconDanger: {
    backgroundColor: colors.dangerSoft,
  },
  rowLabel: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  rowLabelDanger: {
    color: colors.danger,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginLeft: 62,
  },
  themeBlock: {
    paddingHorizontal: 14,
    paddingVertical: 16,
    gap: 14,
  },
  themeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  themeHeaderText: {
    flex: 1,
    minWidth: 0,
    gap: 4,
    paddingTop: 2,
  },
  themeTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  themeSubtitle: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.mutedText,
    lineHeight: 18,
  },
  themeChips: {
    flexDirection: 'row',
    gap: 8,
  },
  themeChip: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeChipSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  themeChipPressed: {
    opacity: 0.92,
  },
  themeChipLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.mutedText,
  },
  themeChipLabelSelected: {
    color: colors.primary,
    fontWeight: '800',
  },
  });
}
