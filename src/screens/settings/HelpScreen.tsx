import React, { useCallback, useMemo } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { AppColors } from '../../theme/colors';
import { useSharedStyles, useTheme } from '../../theme';
import type { MainAppStackParamList } from '../../navigation/types';
import { buildAppRefreshControl } from '../../components/AppRefreshControl';
import { RefreshableScrollView } from '../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';

const SUPPORT_EMAIL = 'support@trinityfinance.app';

type Nav = NativeStackNavigationProp<MainAppStackParamList>;

type FaqItem = { q: string; a: string };

const FAQ_ITEMS: FaqItem[] = [
  {
    q: 'How do I record a payment?',
    a: 'Open Pay from your borrower home, choose the lender and due instalment, enter the amount and optional receipts, then submit. Your lender can verify the payment in their app.',
  },
  {
    q: 'Where can I see proofs and remarks?',
    a: 'Open the borrowing detail (agreement) from your home list. Payment schedule rows show remarks and let you view proofs in the in-app viewer. Lenders see the same on their agreement detail screen.',
  },
  {
    q: 'How do notifications and reminders work?',
    a: 'The app may link out to your phone dialer or WhatsApp when you choose to contact someone. Enable notifications in system settings if your build uses push alerts.',
  },
  {
    q: 'I need to fix my profile details',
    a: 'Open Settings → Account to review synced profile information. If something is wrong, update your details during onboarding or contact your administrator.',
  },
];

function openEmail() {
  const q = encodeURIComponent('Trinity Finance — Help request');
  void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${q}`).catch(() => {});
}

export function HelpScreen() {
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const styles = useMemo(() => makeHelpScreenStyles(colors), [colors]);
  const navigation = useNavigation<Nav>();
  const noopRefresh = useCallback(async () => {}, []);
  const { refreshing, onRefresh } = usePullToRefresh(noopRefresh);

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <RefreshableScrollView
        style={sharedStyles.screen}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
      >
        <View style={styles.hero}>
          <View style={styles.heroIconRow}>
            <View style={styles.heroIcon}>
              <Ionicons name="help-buoy-outline" size={28} color={colors.primary} />
            </View>
            <View style={styles.heroTextCol}>
              <Text style={styles.heroTitle}>How can we help?</Text>
              <Text style={styles.heroSub}>
                Quick answers below. For account or data issues, reach out by email.
              </Text>
            </View>
          </View>
          <Pressable
            onPress={openEmail}
            style={({ pressed }) => [styles.primaryCta, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Email support"
          >
            <Ionicons name="mail-outline" size={20} color={colors.white} />
            <Text style={styles.primaryCtaText}>Email support</Text>
          </Pressable>
          <Text style={styles.emailHint}>{SUPPORT_EMAIL}</Text>
        </View>

        <Text style={styles.sectionLabel}>Common questions</Text>
        {FAQ_ITEMS.map(item => (
          <View key={item.q} style={styles.faqCard}>
            <View style={styles.faqQRow}>
              <Ionicons name="chatbubble-ellipses-outline" size={18} color={colors.primary} />
              <Text style={styles.faqQ}>{item.q}</Text>
            </View>
            <Text style={styles.faqA}>{item.a}</Text>
          </View>
        ))}

        <Text style={styles.sectionLabel}>Legal</Text>
        <View style={styles.card}>
          <Pressable
            onPress={() => navigation.navigate('Legal', { kind: 'terms' })}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            accessibilityRole="button"
          >
            <View style={styles.rowIcon}>
              <Ionicons name="document-text-outline" size={20} color={colors.primary} />
            </View>
            <Text style={styles.rowLabel}>Terms & conditions</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.mutedText} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable
            onPress={() => navigation.navigate('Legal', { kind: 'privacy' })}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            accessibilityRole="button"
          >
            <View style={styles.rowIcon}>
              <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
            </View>
            <Text style={styles.rowLabel}>Privacy policy</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.mutedText} />
          </Pressable>
        </View>

        <View style={styles.tipCard}>
          <Ionicons name="bulb-outline" size={22} color={colors.warningText} />
          <Text style={styles.tipText}>
            For lost access or urgent security concerns, email support from the address you used to register so we can
            verify your identity faster.
          </Text>
        </View>
      </RefreshableScrollView>
    </SafeAreaView>
  );
}

function makeHelpScreenStyles(colors: AppColors) {
  return StyleSheet.create({
  scroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 36,
    gap: 10,
  },
  hero: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 14,
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
    elevation: 3,
  },
  heroIconRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTextCol: { flex: 1, gap: 6 },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.3,
  },
  heroSub: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.mutedText,
    fontWeight: '500',
  },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 14,
  },
  primaryCtaText: { fontSize: 16, fontWeight: '700', color: colors.white },
  emailHint: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.mutedText,
    textAlign: 'center',
  },
  pressed: { opacity: 0.9 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 8,
    marginBottom: 2,
    marginLeft: 4,
  },
  faqCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  faqQRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  faqQ: { flex: 1, fontSize: 15, fontWeight: '800', color: colors.text, lineHeight: 21 },
  faqA: { fontSize: 14, lineHeight: 21, color: colors.mutedText, fontWeight: '500', marginLeft: 28 },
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
  rowPressed: { backgroundColor: colors.surface },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.text },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginLeft: 62,
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginTop: 6,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.pendingSoft,
    borderWidth: 1,
    borderColor: colors.warningSoft,
  },
  tipText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: colors.warningText,
    fontWeight: '600',
  },
  });
}
