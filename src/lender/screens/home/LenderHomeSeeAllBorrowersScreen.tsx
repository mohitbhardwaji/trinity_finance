import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { HomeSeeAllHeader } from '../../components/home/HomeSeeAllHeader';
import { colors } from '../../../theme';
import { useAppSelector } from '../../../store/hooks';
import { initials } from '../../../utils/currency';
import { uniqueBorrowersFromAgreements } from '../../utils/lenderHomeLists';

const AVATAR_RING = ['#7C3AED', '#0D9488', '#3D5AFE', '#0EA5E9', '#059669', '#C026D3'] as const;

export function LenderHomeSeeAllBorrowersScreen() {
  const navigation = useNavigation();
  const { agreements, currentUserId } = useAppSelector(s => s);
  const parentNav = () => navigation.getParent() as { navigate: (n: string, p?: object) => void } | undefined;

  const lenderAgreements = useMemo(
    () => agreements.filter(a => a.lender.id === currentUserId),
    [agreements, currentUserId],
  );
  const borrowers = useMemo(() => uniqueBorrowersFromAgreements(lenderAgreements), [lenderAgreements]);

  const openBorrower = (borrowerId: string, borrowerName: string) => {
    parentNav()?.navigate('LenderBorrowers', { screen: 'BorrowerDashboard', params: { borrowerId, borrowerName } });
  };

  const openCreate = () => {
    parentNav()?.navigate('LenderAgreements', { screen: 'CreateAgreement', params: { lenderOnly: true } });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <HomeSeeAllHeader title="Your borrowers" />
        <Text style={styles.sub}>Tap a borrower to open their dashboard — same layout as on home.</Text>

        <View style={styles.gridWrap}>
          <View style={styles.gridItem}>
            <Pressable style={styles.addCircle} onPress={openCreate} accessibilityRole="button" accessibilityLabel="Add agreement">
              <Ionicons name="add" size={28} color={colors.white} />
            </Pressable>
            <Text style={styles.addLabel}>Add</Text>
          </View>
          {borrowers.map((b, i) => (
            <Pressable
              key={b.id}
              style={styles.gridItem}
              onPress={() => openBorrower(b.id, b.name)}
              accessibilityRole="button"
              accessibilityLabel={b.name}
            >
              <View style={[styles.avatar, { borderColor: AVATAR_RING[i % AVATAR_RING.length] }]}>
                <Text style={styles.avatarText}>{initials(b.name)}</Text>
              </View>
              <Text style={styles.name} numberOfLines={2}>
                {b.name}
              </Text>
            </Pressable>
          ))}
        </View>

        {borrowers.length === 0 ? (
          <Text style={styles.empty}>No borrowers yet. Create an agreement to add someone here.</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 20, paddingBottom: 32 },
  sub: { fontSize: 13, color: colors.mutedText, lineHeight: 19, marginBottom: 16 },
  addCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addLabel: { marginTop: 8, fontSize: 12, fontWeight: '700', color: colors.text, textAlign: 'center' },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -8,
  },
  gridItem: {
    width: '33.33%',
    paddingHorizontal: 8,
    marginBottom: 20,
    alignItems: 'center',
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  avatarText: { fontSize: 18, fontWeight: '800', color: colors.primary },
  name: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
    maxWidth: 100,
  },
  empty: { fontSize: 14, color: colors.mutedText, textAlign: 'center', marginTop: 24 },
});
