import React, { useCallback, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { AppColors } from '../../theme/colors';
import { useSharedStyles, useTheme } from '../../theme';
import type { MainAppStackParamList } from '../../navigation/types';
import { buildAppRefreshControl } from '../../components/AppRefreshControl';
import { RefreshableScrollView } from '../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';

type Props = NativeStackScreenProps<MainAppStackParamList, 'Legal'>;

const EFFECTIVE_DATE = '18 April 2026';

type LegalSection = { title: string; body: string[] };

const TERMS_META = {
  kicker: 'Legal',
  title: 'Terms & conditions',
  subtitle:
    'These terms govern your use of the Trinity Finance mobile application and related services between lenders and borrowers.',
  sections: [
    {
      title: '1. Agreement to terms',
      body: [
        'By accessing or using Trinity Finance (“the App”), you agree to be bound by these terms. If you do not agree, do not use the App.',
        'We may update these terms from time to time. Continued use after changes constitutes acceptance of the revised terms.',
      ],
    },
    {
      title: '2. Nature of the service',
      body: [
        'The App helps record loan agreements, schedules, payment proofs, and communications between parties. It does not itself transfer money or provide regulated lending, brokerage, or legal advice.',
        'You are responsible for the accuracy of information you enter and for complying with applicable laws in your jurisdiction.',
      ],
    },
    {
      title: '3. Accounts and security',
      body: [
        'You must provide accurate registration information and keep your credentials confidential.',
        'Notify us promptly if you suspect unauthorized access to your account.',
      ],
    },
    {
      title: '4. User conduct',
      body: [
        'Do not use the App for unlawful purposes, harassment, or to upload malicious content.',
        'Respect intellectual property and privacy of other users.',
      ],
    },
    {
      title: '5. Limitation of liability',
      body: [
        'The App is provided “as is” to the fullest extent permitted by law. We are not liable for indirect or consequential losses arising from use of the App.',
        'Nothing in these terms excludes liability that cannot be excluded under applicable law.',
      ],
    },
    {
      title: '6. Contact',
      body: [
        'For questions about these terms, contact your administrator or the support channel shown in the Help section of the App.',
      ],
    },
  ] satisfies LegalSection[],
};

const PRIVACY_META = {
  kicker: 'Privacy',
  title: 'Privacy policy',
  subtitle:
    'This policy describes how Trinity Finance handles information in the App. A production deployment should be reviewed by legal counsel for your region.',
  sections: [
    {
      title: '1. Information we process',
      body: [
        'We process account details (such as name, phone, email, and address) and loan-related data you or your counterparty submit (amounts, schedules, proofs, remarks).',
        'Device and technical data may be processed as needed to operate and secure the service.',
      ],
    },
    {
      title: '2. How we use information',
      body: [
        'To provide core features: authentication, agreements, payments workflow, reminders, and in-app viewing of documents you upload.',
        'To improve reliability and security, and to comply with legal obligations where applicable.',
      ],
    },
    {
      title: '3. Storage and sharing',
      body: [
        'Data is stored using our configured backend (e.g. Supabase). Files such as proofs may be stored in secure object storage with access controlled by your project policies.',
        'We do not sell your personal information. Data may be shared with service providers strictly as needed to run the App, or when required by law.',
      ],
    },
    {
      title: '4. Retention',
      body: [
        'Retention periods should align with your business and legal requirements. Administrators can define deletion and archival practices in the backend.',
      ],
    },
    {
      title: '5. Your choices',
      body: [
        'You may request access, correction, or deletion of your account data where applicable law provides such rights. Use in-app support or your organization’s process.',
        'Some features (e.g. opening phone or WhatsApp) use the system apps you choose; we do not control those apps’ privacy practices.',
      ],
    },
    {
      title: '6. Children',
      body: [
        'The App is not directed at children. Do not use the App on behalf of a child without appropriate consent where required.',
      ],
    },
    {
      title: '7. Changes',
      body: [
        'We may update this policy. The effective date at the top of this screen will be revised when material changes are published in the App.',
      ],
    },
  ] satisfies LegalSection[],
};

export function LegalScreen({ route }: Props) {
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const styles = useMemo(() => makeLegalScreenStyles(colors), [colors]);
  const isTerms = route.params.kind === 'terms';
  const meta = isTerms ? TERMS_META : PRIVACY_META;
  const noopRefresh = useCallback(async () => {}, []);
  const { refreshing, onRefresh } = usePullToRefresh(noopRefresh);

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <RefreshableScrollView
        style={sharedStyles.screen}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
      >
        <View style={styles.hero}>
          <View style={styles.heroIconWrap}>
            <Ionicons
              name={isTerms ? 'document-text-outline' : 'shield-checkmark-outline'}
              size={26}
              color={colors.primary}
            />
          </View>
          <Text style={styles.heroKicker}>{meta.kicker}</Text>
          <Text style={styles.heroTitle}>{meta.title}</Text>
          <View style={styles.effectivePill}>
            <Ionicons name="calendar-outline" size={14} color={colors.primaryMuted} />
            <Text style={styles.effectiveText}>Effective {EFFECTIVE_DATE}</Text>
          </View>
          <Text style={styles.heroLead}>{meta.subtitle}</Text>
        </View>

        {meta.sections.map(section => (
          <View key={section.title} style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            {section.body.map((para, i) => (
              <Text key={i} style={styles.sectionBody}>
                {para}
              </Text>
            ))}
          </View>
        ))}

        <View style={styles.footnote}>
          <Ionicons name="information-circle-outline" size={18} color={colors.mutedText} />
          <Text style={styles.footnoteText}>
            This text is a structured template for in-app display. Replace or extend it with counsel-approved copy
            before public release.
          </Text>
        </View>
      </RefreshableScrollView>
    </SafeAreaView>
  );
}

function makeLegalScreenStyles(colors: AppColors) {
  return StyleSheet.create({
  scroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
    gap: 12,
  },
  hero: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 10,
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 3,
  },
  heroIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  heroKicker: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.primaryMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: 2,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.4,
  },
  effectivePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  effectiveText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.mutedText,
  },
  heroLead: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.mutedText,
    fontWeight: '500',
    marginTop: 4,
  },
  sectionCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.2,
  },
  sectionBody: {
    fontSize: 14,
    lineHeight: 22,
    color: colors.text,
    fontWeight: '500',
    opacity: 0.92,
  },
  footnote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 4,
  },
  footnoteText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: colors.mutedText,
    fontWeight: '500',
  },
  });
}

