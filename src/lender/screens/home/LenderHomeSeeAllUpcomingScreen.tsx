import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { HomeSeeAllHeader } from '../../components/home/HomeSeeAllHeader';
import { UpcomingPaymentRow } from '../../components/home/UpcomingPaymentRow';
import { colors } from '../../../theme';
import { useAppSelector } from '../../../store/hooks';
import { buildUpcomingPaymentRows } from '../../utils/lenderHomeLists';

export function LenderHomeSeeAllUpcomingScreen() {
  const navigation = useNavigation();
  const { agreements, currentUserId } = useAppSelector(s => s);
  const parentNav = () => navigation.getParent() as { navigate: (n: string, p?: object) => void } | undefined;

  const lenderAgreements = useMemo(
    () => agreements.filter(a => a.lender.id === currentUserId),
    [agreements, currentUserId],
  );

  const rows = useMemo(() => buildUpcomingPaymentRows(lenderAgreements), [lenderAgreements]);

  const openAgreement = (agreementId: string) => {
    parentNav()?.navigate('LenderAgreements', { screen: 'AgreementDetail', params: { agreementId } });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <HomeSeeAllHeader title="Upcoming payments" />
        <Text style={styles.sub}>Every pending instalment you are owed — same rows as on home.</Text>

        <View style={styles.list}>
          {rows.map((row, index) => (
            <UpcomingPaymentRow
              key={`${row.agreementId}-${row.paymentId}`}
              row={row}
              index={index}
              featured={index === 0}
              onPress={() => openAgreement(row.agreementId)}
            />
          ))}
        </View>

        {rows.length === 0 ? (
          <Text style={styles.empty}>No pending instalments to collect.</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingBottom: 32 },
  sub: { fontSize: 13, color: colors.mutedText, lineHeight: 19, marginBottom: 12 },
  list: { gap: 10 },
  empty: { fontSize: 14, color: colors.mutedText, textAlign: 'center', marginTop: 24 },
});
