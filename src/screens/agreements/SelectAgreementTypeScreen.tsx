import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { AppColors } from '../../theme/colors';
import { useSharedStyles, useTheme } from '../../theme';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import type { AgreementFlowParamList } from '../../navigation/AgreementFlowParamList';
import { getLoanTypeFormsWithRefresh } from '../../auth/api';
import { useErrorToast } from '../../components/ErrorToastProvider';
import { setAuthTokens } from '../../store/agreementsSlice';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { mapLoanTypeFormToCard, resolveAgreementCardColors } from './agreementModelConfig';
import { SkeletonBlock } from '../../components/SkeletonBlock';
import { buildAppRefreshControl } from '../../components/AppRefreshControl';
import { RefreshableScrollView } from '../../components/RefreshableScrollView';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';

function makeSelectAgreementTypeStyles(colors: AppColors) {
  return StyleSheet.create({
    scrollContent: { paddingTop: 8, paddingBottom: 28, gap: 14 },
    hero: { marginBottom: 6 },
    heroTitle: { fontSize: 22, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
    heroSub: {
      marginTop: 8,
      fontSize: 14,
      color: colors.mutedText,
      lineHeight: 20,
      maxWidth: 340,
    },
    cardWrap: {
      borderRadius: 22,
      ...Platform.select({
        ios: {
          shadowColor: '#1e1b4b',
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.12,
          shadowRadius: 20,
        },
        android: { elevation: 6 },
        default: {},
      }),
    },
    cardPressed: { opacity: 0.92, transform: [{ scale: 0.99 }] },
    card: {
      borderRadius: 22,
      overflow: 'hidden',
      flexDirection: 'row',
      minHeight: 168,
    },
    cardLeft: {
      flex: 1.15,
      paddingVertical: 16,
      paddingHorizontal: 16,
      justifyContent: 'center',
      gap: 4,
    },
    cardTitle: { fontSize: 16, fontWeight: '800', color: colors.text, lineHeight: 21 },
    cardSubtitle: { fontSize: 12, color: colors.mutedText, lineHeight: 17, marginTop: 2 },
    metricLabel: {
      marginTop: 10,
      fontSize: 10,
      fontWeight: '800',
      color: colors.mutedText,
      letterSpacing: 0.6,
    },
    metricValue: { fontSize: 15, fontWeight: '800', color: colors.text, marginTop: 2 },
    detailsBtn: {
      alignSelf: 'flex-start',
      marginTop: 12,
      paddingHorizontal: 18,
      paddingVertical: 9,
      borderRadius: 999,
    },
    detailsBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
    cardRight: {
      width: '36%',
      minWidth: 118,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    iconBlob: {
      position: 'absolute',
      width: 120,
      height: 120,
      borderRadius: 60,
      right: -24,
      top: -20,
    },
    cardIllustration: { opacity: 0.95 },
    emptyCard: {
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.white,
      minHeight: 96,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 14,
      gap: 6,
    },
    emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
    emptySub: { fontSize: 12, color: colors.mutedText, textAlign: 'center' },
  });
}

export function SelectAgreementTypeScreen() {
  const sharedStyles = useSharedStyles();
  const { colors, isDark } = useTheme();
  const styles = useMemo(() => makeSelectAgreementTypeStyles(colors), [colors]);
  const dispatch = useAppDispatch();
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<AgreementFlowParamList, 'SelectAgreementType'>>();
  const { showErrorToast } = useErrorToast();
  const accessToken = useAppSelector(s => s.auth.accessToken);
  const refreshToken = useAppSelector(s => s.auth.refreshToken);
  const [loading, setLoading] = useState(false);
  const [cards, setCards] = useState<Array<ReturnType<typeof mapLoanTypeFormToCard>>>([]);
  const lenderOnly = route.params?.lenderOnly === true;

  const loadForms = useCallback(
    async (opts?: { showSkeleton?: boolean }) => {
      const showSkeleton = opts?.showSkeleton ?? false;
      if (!accessToken || !refreshToken) return;
      if (showSkeleton) setLoading(true);
      try {
        const result = await getLoanTypeFormsWithRefresh({ accessToken, refreshToken });
        dispatch(
          setAuthTokens({
            accessToken: result.session.accessToken,
            refreshToken: result.session.refreshToken,
          }),
        );
        if (result.forms.length > 0) {
          setCards(result.forms.map(mapLoanTypeFormToCard));
        }
      } catch (e) {
        showErrorToast(e instanceof Error ? e.message : 'Unable to load agreement types');
      } finally {
        if (showSkeleton) setLoading(false);
      }
    },
    [accessToken, refreshToken, dispatch, showErrorToast],
  );

  useEffect(() => {
    void loadForms({ showSkeleton: true });
  }, [loadForms]);

  const { refreshing, onRefresh } = usePullToRefresh(() => loadForms({ showSkeleton: false }));

  const list = useMemo(() => cards, [cards]);

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <RefreshableScrollView
        style={sharedStyles.screen}
        contentContainerStyle={[sharedStyles.listContent, styles.scrollContent]}
        showsVerticalScrollIndicator={false}
        refreshControl={buildAppRefreshControl({ colors, refreshing, onRefresh })}
      >
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Choose loan structure</Text>
          <Text style={styles.heroSub}>
            Pick the agreement type that matches how you and the borrower want to work together.
          </Text>
        </View>

        {loading
          ? [0, 1, 2].map(idx => (
              <View key={`loan-type-skeleton-${idx}`} style={styles.cardWrap}>
                <View style={styles.card}>
                  <View style={styles.cardLeft}>
                    <SkeletonBlock style={{ width: '82%', height: 18 }} />
                    <SkeletonBlock style={{ width: '95%', height: 12, marginTop: 2 }} />
                    <SkeletonBlock style={{ width: '68%', height: 12 }} />
                    <SkeletonBlock style={{ width: '48%', height: 10, marginTop: 8 }} />
                    <SkeletonBlock style={{ width: '56%', height: 15 }} />
                    <SkeletonBlock style={{ width: 96, height: 34, borderRadius: 999, marginTop: 8 }} />
                  </View>
                  <View style={styles.cardRight}>
                    <SkeletonBlock style={{ width: 88, height: 88, borderRadius: 44 }} />
                  </View>
                </View>
              </View>
            ))
          : null}

        {!loading && list.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No agreement types found</Text>
            <Text style={styles.emptySub}>Please add loan type forms in backend and try again.</Text>
          </View>
        ) : null}

        {list.map(card => {
          const chrome = resolveAgreementCardColors(card, isDark);
          return (
          <Pressable
            key={card.key}
            onPress={() =>
              navigation.navigate('CreateAgreement', {
                lenderOnly,
                loanTypeFormKey: card.key,
                agreementModel: card.key,
              })
            }
            style={({ pressed }) => [styles.cardWrap, pressed && styles.cardPressed]}
          >
            <View style={[styles.card, { backgroundColor: chrome.leftBg }]}>
              <View style={styles.cardLeft}>
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {card.title}
                </Text>
                <Text style={styles.cardSubtitle} numberOfLines={2}>
                  {card.subtitle}
                </Text>
                <Text style={styles.metricLabel}>{card.highlightLabel}</Text>
                <Text style={styles.metricValue}>{card.highlightValue}</Text>
                <View style={[styles.detailsBtn, { backgroundColor: chrome.buttonBg }]}>
                  <Text style={styles.detailsBtnText}>Continue</Text>
                </View>
              </View>
              <View style={[styles.cardRight, { backgroundColor: chrome.rightBg }]}>
                <View style={[styles.iconBlob, { backgroundColor: chrome.iconTint }]} />
                <Ionicons
                  name={card.icon}
                  size={72}
                  color={colors.text}
                  style={[styles.cardIllustration, { opacity: 0.14 }]}
                />
              </View>
            </View>
          </Pressable>
          );
        })}
      </RefreshableScrollView>
    </SafeAreaView>
  );
}
