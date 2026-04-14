import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { FeaturedAgreementCard } from '../../components/home/FeaturedAgreementCard';
import { HomeSeeAllHeader } from '../../components/home/HomeSeeAllHeader';
import { colors } from '../../../theme';
import { useAppSelector } from '../../../store/hooks';
import { formatCompactInr } from '../../../utils/currency';
import { agreementsWithPendingSorted } from '../../utils/lenderHomeLists';

export function LenderHomeSeeAllRecentFocusScreen() {
  const navigation = useNavigation();
  const { agreements, currentUserId } = useAppSelector(s => s);
  const parentNav = () => navigation.getParent() as { navigate: (n: string, p?: object) => void } | undefined;

  const lenderAgreements = useMemo(
    () => agreements.filter(a => a.lender.id === currentUserId),
    [agreements, currentUserId],
  );

  const focused = useMemo(() => agreementsWithPendingSorted(lenderAgreements), [lenderAgreements]);

  const openAgreement = (agreementId: string) => {
    parentNav()?.navigate('LenderAgreements', { screen: 'AgreementDetail', params: { agreementId } });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <HomeSeeAllHeader title="Recent focus" />
        <Text style={styles.sub}>Agreements with pending instalments — same cards as on home.</Text>

        <View style={styles.list}>
          {focused.map(({ agreement, pendingTotal }) => (
            <View key={agreement.id} style={styles.cardWrap}>
              <FeaturedAgreementCard
                agreement={agreement}
                primaryLine={agreement.title}
                secondaryLine={agreement.model}
                amountLabel={formatCompactInr(pendingTotal)}
                onPress={() => openAgreement(agreement.id)}
              />
            </View>
          ))}
        </View>

        {focused.length === 0 ? (
          <Text style={styles.empty}>Nothing in focus right now — no pending collections on your agreements.</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingBottom: 32 },
  sub: { fontSize: 13, color: colors.mutedText, lineHeight: 19, marginBottom: 16 },
  list: { gap: 14 },
  cardWrap: {},
  empty: { fontSize: 14, color: colors.mutedText, textAlign: 'center', marginTop: 24 },
});
