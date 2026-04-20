import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { setAuthTokens } from '../../store/agreementsSlice';
import { getRemindersWithRefresh, type LenderReminderApiRow } from '../../auth/api';
import { useErrorToast } from '../../components/ErrorToastProvider';
import { buildAppRefreshControl } from '../../components/AppRefreshControl';
import { RefreshableScrollView } from '../../components/RefreshableScrollView';
import { isScrollNearBottom } from '../../utils/scrollPagination';
import type { AppColors } from '../../theme/colors';
import { useSharedStyles, useTheme } from '../../theme';
import { formatInr } from '../../utils/currency';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

function startOfDay(d: Date): Date {
  const x = new Date(d.getTime());
  x.setHours(0, 0, 0, 0);
  return x;
}

function parseLocalDay(iso: string): Date {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(n => Number.isNaN(n))) {
    return startOfDay(new Date(iso));
  }
  const [y, m, day] = parts;
  return startOfDay(new Date(y, m - 1, day));
}

function formatDueLabel(iso: string): string {
  const d = parseLocalDay(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}, ${d.getFullYear()}`;
}

/** Compact due line e.g. "5 Nov 2026" */
function formatDueShort(iso: string): string {
  const d = parseLocalDay(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function digitsOnly(phone: string): string {
  return phone.replace(/\D/g, '');
}

function daysLabel(daysDiff: number, overdue: boolean): string {
  if (overdue) {
    const n = Math.abs(daysDiff);
    return n === 1 ? 'Overdue by 1 day' : `Overdue by ${n} days`;
  }
  if (daysDiff === 0) return 'Due today';
  if (daysDiff === 1) return '1 day left';
  return `${daysDiff} days left`;
}

type ReminderRow = {
  agreementId: string;
  agreementTitle: string;
  paymentId: string;
  dueDate: string;
  amount: number;
  method?: string;
  borrowerName: string;
  borrowerPhone: string;
  overdue: boolean;
  daysDiff: number;
  /** From API `label` (e.g. "Due in 2 days") when present. */
  timelineLabel?: string;
};

function reminderRowKey(r: ReminderRow): string {
  return `${r.agreementId}-${r.paymentId}`;
}

function mergeLenderReminderRows(prev: ReminderRow[], incoming: ReminderRow[]): ReminderRow[] {
  const keys = new Set(prev.map(reminderRowKey));
  const out = [...prev];
  for (const r of incoming) {
    const k = reminderRowKey(r);
    if (!keys.has(k)) {
      keys.add(k);
      out.push(r);
    }
  }
  return out;
}

function maskPhone(phone: string): string {
  const d = digitsOnly(phone);
  if (d.length <= 4) return phone.trim();
  return `••${d.slice(-4)}`;
}

function parseInrFromReminderMessage(message: string): number | null {
  const m = message.match(/₹\s*([\d,.]+)/);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

function apiReminderToRow(item: LenderReminderApiRow, overdue: boolean): ReminderRow {
  const dueDate = item.due_date;
  const today = startOfDay(new Date());
  const due = parseLocalDay(dueDate);
  const daysDiff = Number.isNaN(due.getTime())
    ? 0
    : Math.round((due.getTime() - today.getTime()) / 86400000);
  return {
    agreementId: item.loan_id,
    agreementTitle: item.loan_title || 'Loan',
    paymentId: item.reminder_id,
    dueDate,
    amount: parseInrFromReminderMessage(item.message) ?? 0,
    borrowerName: item.borrower_name,
    borrowerPhone: item.borrower_phone,
    overdue,
    daysDiff,
    timelineLabel: item.label?.trim() || undefined,
  };
}

type LenderRemindersStyles = ReturnType<typeof makeLenderRemindersStyles>;
function makeLenderRemindersStyles(colors: AppColors) {
  return StyleSheet.create({
    scrollContent: {
      paddingTop: 6,
    },
    loadingWrap: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 24,
      gap: 10,
    },
    loadingText: { fontSize: 13, color: colors.mutedText, fontWeight: '600' },
    heroCard: {
      backgroundColor: colors.white,
      borderColor: colors.border,
      ...Platform.select({
        ios: {
          shadowColor: colors.cardShadow,
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.12,
          shadowRadius: 16,
        },
        android: {
          elevation: 6,
        },
        default: {},
      }),
    },
    sectionHeading: {
      fontSize: 11,
      fontWeight: '800',
      color: colors.mutedText,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: 5,
      marginTop: 2,
    },
    cardWrap: {
      marginBottom: 11,
    },
    card: {
      backgroundColor: colors.white,
      borderRadius: 20,
      padding: 15,
      borderWidth: 1,
      borderColor: colors.border,
      ...Platform.select({
        ios: {
          shadowColor: colors.cardShadow,
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.14,
          shadowRadius: 20,
        },
        android: { elevation: 8 },
        default: {},
      }),
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 11,
    },
    cardHeaderPressed: { opacity: 0.92 },
    iconTile: {
      width: 46,
      height: 46,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconTileOverdue: {
      backgroundColor: colors.dangerSoft,
    },
    iconTileUpcoming: {
      backgroundColor: colors.purpleSoft,
    },
    headerText: {
      flex: 1,
      minWidth: 0,
    },
    cardTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.3,
      lineHeight: 20,
    },
    cardSubtitle: {
      marginTop: 4,
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },
    cardDue: {
      marginTop: 3,
      fontSize: 12,
      fontWeight: '500',
      color: colors.mutedText,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: 12,
    },
    metricsRow: {
      flexDirection: 'row',
      gap: 12,
    },
    metricsRowSecond: {
      flexDirection: 'row',
      gap: 12,
      marginTop: 10,
    },
    metric: {
      flex: 1,
      minWidth: 0,
    },
    metricLabel: {
      fontSize: 11,
      fontWeight: '600',
      color: colors.mutedText,
      marginBottom: 4,
    },
    metricValue: {
      fontSize: 16,
      fontWeight: '800',
      color: colors.text,
      letterSpacing: -0.4,
    },
    metricValueSmall: {
      fontSize: 14,
      fontWeight: '700',
      color: colors.text,
    },
    metricValueOk: {
      color: colors.purpleMuted,
      fontSize: 14,
    },
    metricValueAlert: {
      color: colors.danger,
      fontSize: 14,
    },
    ctaOuter: {
      marginTop: 16,
      borderRadius: 999,
      overflow: 'hidden',
      flexDirection: 'row',
      alignItems: 'stretch',
      backgroundColor: '#EDE9FE',
      borderWidth: 1,
      borderColor: 'rgba(124, 58, 237, 0.22)',
      ...Platform.select({
        ios: {
          shadowColor: colors.purple,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.12,
          shadowRadius: 6,
        },
        android: { elevation: 2 },
        default: {},
      }),
    },
    ctaOuterPressed: {
      opacity: 0.94,
      transform: [{ scale: 0.99 }],
    },
    ctaAccent: {
      width: 6,
      backgroundColor: colors.purple,
    },
    ctaInner: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      paddingVertical: 12,
      paddingHorizontal: 16,
      paddingRight: 14,
    },
    ctaText: {
      color: colors.purple,
      fontSize: 15,
      fontWeight: '700',
    },
    ctaIconCircle: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: colors.white,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: 'rgba(124, 58, 237, 0.2)',
    },
    linkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 11,
      gap: 8,
    },
    linkText: {
      fontSize: 13,
      fontWeight: '600',
      color: colors.mutedText,
    },
    linkSep: {
      fontSize: 13,
      color: colors.border,
      fontWeight: '400',
    },
    emptyCard: {
      paddingVertical: 15,
      paddingHorizontal: 12,
      borderRadius: 14,
      backgroundColor: colors.white,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 8,
      ...Platform.select({
        ios: {
          shadowColor: colors.cardShadow,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.1,
          shadowRadius: 14,
        },
        android: { elevation: 5 },
        default: {},
      }),
    },
    emptyText: { fontSize: 13, color: colors.mutedText, textAlign: 'center' },
  });
}

function ReminderCard({
  styles,
  colors,
  row,
  remindersSent,
  onOpenAgreement,
  onSendReminder,
  onCallBorrower,
}: {
  styles: LenderRemindersStyles;
  colors: AppColors;
  row: ReminderRow;
  remindersSent: number;
  onOpenAgreement: () => void;
  onSendReminder: () => void;
  onCallBorrower: () => void;
}) {
  const subtitle = `${row.borrowerName} · ${maskPhone(row.borrowerPhone)}`;
  const methodLine = row.method?.trim() ? row.method.trim() : 'Method not set';

  return (
    <View style={styles.cardWrap}>
      <View style={styles.card}>
        <Pressable
          onPress={onOpenAgreement}
          style={({ pressed }) => [styles.cardHeader, pressed && styles.cardHeaderPressed]}
          accessibilityRole="button"
          accessibilityLabel={`Open agreement ${row.agreementTitle}`}
        >
          <View
            style={[
              styles.iconTile,
              row.overdue ? styles.iconTileOverdue : styles.iconTileUpcoming,
            ]}
          >
            <Ionicons
              name={row.overdue ? 'alert-circle' : 'calendar-outline'}
              size={23}
              color={row.overdue ? colors.danger : colors.purpleMuted}
            />
          </View>
          <View style={styles.headerText}>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {row.agreementTitle}
            </Text>
            <Text style={styles.cardSubtitle} numberOfLines={1}>
              {subtitle}
            </Text>
            <Text style={styles.cardDue}>Due date: {formatDueShort(row.dueDate)}</Text>
          </View>
        </Pressable>

        <View style={styles.divider} />

        <View style={styles.metricsRow}>
          <View style={styles.metric}>
            <Text style={styles.metricLabel}>Instalment amount</Text>
            <Text style={styles.metricValue}>{formatInr(row.amount)}</Text>
          </View>
          <View style={styles.metric}>
            <Text style={styles.metricLabel}>Timeline</Text>
            <Text
              style={[styles.metricValue, row.overdue ? styles.metricValueAlert : styles.metricValueOk]}
              numberOfLines={2}
            >
              {row.timelineLabel ?? daysLabel(row.daysDiff, row.overdue)}
            </Text>
          </View>
        </View>

        <View style={styles.metricsRowSecond}>
          <View style={styles.metric}>
            <Text style={styles.metricLabel}>Payment method</Text>
            <Text style={styles.metricValueSmall} numberOfLines={1}>
              {methodLine}
            </Text>
          </View>
          <View style={styles.metric}>
            <Text style={styles.metricLabel}>Reminders sent</Text>
            <Text style={styles.metricValueSmall}>{remindersSent > 99 ? '99+' : remindersSent}</Text>
          </View>
        </View>

        <Pressable
          onPress={onSendReminder}
          style={({ pressed }) => [styles.ctaOuter, pressed && styles.ctaOuterPressed]}
          accessibilityRole="button"
          accessibilityLabel="Send WhatsApp reminder"
        >
          <View style={styles.ctaAccent} />
          <View style={styles.ctaInner}>
            <Text style={styles.ctaText}>Send WhatsApp reminder</Text>
            <View style={styles.ctaIconCircle}>
              <Ionicons name="arrow-forward" size={16} color={colors.purple} />
            </View>
          </View>
        </Pressable>

        <View style={styles.linkRow}>
          <Pressable onPress={onOpenAgreement} hitSlop={8} accessibilityRole="button">
            <Text style={styles.linkText}>View agreement</Text>
          </Pressable>
          <Text style={styles.linkSep}>·</Text>
          <Pressable onPress={onCallBorrower} hitSlop={8} accessibilityRole="button">
            <Text style={styles.linkText}>Call borrower</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export function LenderRemindersScreen() {
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const styles = useMemo(() => makeLenderRemindersStyles(colors), [colors]);
  const navigation = useNavigation();
  const dispatch = useAppDispatch();
  const { accessToken, refreshToken, backendRole } = useAppSelector(s => s.auth);
  const { showErrorToast } = useErrorToast();
  const [reminderCounts, setReminderCounts] = useState<Record<string, number>>({});
  const [overdueRows, setOverdueRows] = useState<ReminderRow[]>([]);
  const [upcomingRows, setUpcomingRows] = useState<ReminderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [remindersPage, setRemindersPage] = useState(1);
  const [remindersHasMore, setRemindersHasMore] = useState(false);
  const [loadingMoreReminders, setLoadingMoreReminders] = useState(false);

  const remindersRole = backendRole === 'admin' ? 'admin' : 'lender';

  const readRemindersHasMore = useCallback(
    (page: number, totalPages: number, limit: number, overdueCount: number, upcomingCount: number) => {
      if (totalPages > 0) return page < totalPages;
      return overdueCount + upcomingCount >= limit;
    },
    [],
  );

  const loadReminders = useCallback(
    async (mode: 'initial' | 'refresh') => {
      if (!accessToken || !refreshToken) {
        setOverdueRows([]);
        setUpcomingRows([]);
        setRemindersPage(1);
        setRemindersHasMore(false);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (mode === 'initial') setLoading(true);
      else setRefreshing(true);
      try {
        const result = await getRemindersWithRefresh(
          { accessToken, refreshToken },
          { page: 1, role: remindersRole },
        );
        dispatch(
          setAuthTokens({
            accessToken: result.session.accessToken,
            refreshToken: result.session.refreshToken,
          }),
        );
        setOverdueRows(result.data.overdue.map(r => apiReminderToRow(r, true)));
        setUpcomingRows(result.data.upcoming.map(r => apiReminderToRow(r, false)));
        const { page, total_pages, limit } = result.data.pagination;
        setRemindersPage(page);
        setRemindersHasMore(
          readRemindersHasMore(
            page,
            total_pages,
            limit,
            result.data.overdue.length,
            result.data.upcoming.length,
          ),
        );
      } catch (e) {
        showErrorToast(e instanceof Error ? e.message : 'Could not load reminders');
        setOverdueRows([]);
        setUpcomingRows([]);
        setRemindersPage(1);
        setRemindersHasMore(false);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [accessToken, refreshToken, remindersRole, dispatch, readRemindersHasMore, showErrorToast],
  );

  const loadMoreReminders = useCallback(async () => {
    if (!remindersHasMore || loadingMoreReminders || loading || !accessToken || !refreshToken) return;
    const nextPage = remindersPage + 1;
    setLoadingMoreReminders(true);
    try {
      const result = await getRemindersWithRefresh(
        { accessToken, refreshToken },
        { page: nextPage, role: remindersRole },
      );
      dispatch(
        setAuthTokens({
          accessToken: result.session.accessToken,
          refreshToken: result.session.refreshToken,
        }),
      );
      const od = result.data.overdue.map(r => apiReminderToRow(r, true));
      const up = result.data.upcoming.map(r => apiReminderToRow(r, false));
      setOverdueRows(prev => mergeLenderReminderRows(prev, od));
      setUpcomingRows(prev => mergeLenderReminderRows(prev, up));
      const { page, total_pages, limit } = result.data.pagination;
      setRemindersPage(page);
      setRemindersHasMore(
        readRemindersHasMore(page, total_pages, limit, result.data.overdue.length, result.data.upcoming.length),
      );
    } catch (e) {
      showErrorToast(e instanceof Error ? e.message : 'Could not load more reminders');
    } finally {
      setLoadingMoreReminders(false);
    }
  }, [
    accessToken,
    refreshToken,
    dispatch,
    loading,
    loadingMoreReminders,
    readRemindersHasMore,
    remindersHasMore,
    remindersPage,
    remindersRole,
    showErrorToast,
  ]);

  useFocusEffect(
    useCallback(() => {
      void loadReminders('initial');
    }, [loadReminders]),
  );

  const handleSendReminder = useCallback((row: ReminderRow) => {
    const key = reminderRowKey(row);
    setReminderCounts(prev => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }));
    const phone = digitsOnly(row.borrowerPhone);
    const firstName = row.borrowerName.split(/\s+/)[0] ?? 'there';
    const amountLine =
      row.amount > 0
        ? `${formatInr(row.amount)} is due on ${formatDueLabel(row.dueDate)}`
        : `payment due on ${formatDueLabel(row.dueDate)}`;
    const msg = encodeURIComponent(
      `Hi ${firstName}, friendly reminder: ${amountLine} (${row.agreementTitle}).`,
    );
    if (phone.length >= 10) {
      void Linking.openURL(`https://wa.me/${phone}?text=${msg}`).catch(() => {});
    }
  }, []);

  const handleCallBorrower = useCallback((row: ReminderRow) => {
    const raw = row.borrowerPhone.replace(/\s/g, '');
    void Linking.openURL(`tel:${raw}`).catch(() => {});
  }, []);

  const openAgreement = (agreementId: string) => {
    navigation.getParent()?.navigate('LenderAgreements', {
      screen: 'AgreementDetail',
      params: { agreementId },
    });
  };

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <RefreshableScrollView
        style={sharedStyles.screen}
        contentContainerStyle={[sharedStyles.listContent, styles.scrollContent]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onScroll={e => {
          if (isScrollNearBottom(e)) void loadMoreReminders();
        }}
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh: () => void loadReminders('refresh') })}
      >
        <View style={[sharedStyles.cardElevated, styles.heroCard]}>
          <Text style={sharedStyles.sectionTitle}>Reminders</Text>
          <Text style={sharedStyles.metaText}>
            Upcoming and overdue payments from your portfolio. Data loads from your account ({remindersRole} view).
          </Text>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.loadingText}>Loading reminders…</Text>
          </View>
        ) : null}

        <Text style={styles.sectionHeading}>Overdue</Text>
        {!loading && overdueRows.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No overdue pending payments.</Text>
          </View>
        ) : !loading ? (
          overdueRows.map((row, idx) => (
            <ReminderCard
              key={`od-${row.paymentId}-${idx}`}
              styles={styles}
              colors={colors}
              row={row}
              remindersSent={reminderCounts[reminderRowKey(row)] ?? 0}
              onOpenAgreement={() => openAgreement(row.agreementId)}
              onSendReminder={() => handleSendReminder(row)}
              onCallBorrower={() => handleCallBorrower(row)}
            />
          ))
        ) : null}

        <Text style={[styles.sectionHeading, { marginTop: overdueRows.length ? 4 : 0 }]}>Upcoming</Text>
        {!loading && upcomingRows.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No future pending payments on file.</Text>
          </View>
        ) : !loading ? (
          upcomingRows.map((row, idx) => (
            <ReminderCard
              key={`up-${row.paymentId}-${idx}`}
              styles={styles}
              colors={colors}
              row={row}
              remindersSent={reminderCounts[reminderRowKey(row)] ?? 0}
              onOpenAgreement={() => openAgreement(row.agreementId)}
              onSendReminder={() => handleSendReminder(row)}
              onCallBorrower={() => handleCallBorrower(row)}
            />
          ))
        ) : null}

        {loadingMoreReminders ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.loadingText}>Loading more…</Text>
          </View>
        ) : null}
      </RefreshableScrollView>
    </SafeAreaView>
  );
}
