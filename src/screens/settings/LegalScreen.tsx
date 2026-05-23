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
import { getLegalDocumentMeta, LEGAL_EFFECTIVE_DATE } from '../../legal/legalContent';

type Props = NativeStackScreenProps<MainAppStackParamList, 'Legal'>;

export function LegalScreen({ route }: Props) {
  const sharedStyles = useSharedStyles();
  const { colors } = useTheme();
  const styles = useMemo(() => makeLegalScreenStyles(colors), [colors]);
  const isTerms = route.params.kind === 'terms';
  const meta = getLegalDocumentMeta(route.params.kind);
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
            <Text style={styles.effectiveText}>Effective {LEGAL_EFFECTIVE_DATE}</Text>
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

