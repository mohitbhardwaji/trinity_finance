import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { colors } from '../../theme';
import { useAppSelector } from '../../store/hooks';
import type { AgreementStatus } from '../../types';
import { sharedStyles } from '../../styles/sharedStyles';
import { LoanAgreementCard } from '../../components/agreements/LoanAgreementCard';
import type { AgreementFlowParamList } from '../../navigation/AgreementFlowParamList';

function FilterTile({
  icon,
  label,
  value,
  active,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.filterTile,
        active && styles.filterTileActive,
        pressed && styles.filterTilePressed,
      ]}
    >
      <View style={[styles.filterIconCircle, active && styles.filterIconCircleActive]}>
        <Ionicons
          name={icon}
          size={16}
          color={active ? colors.white : colors.primary}
        />
      </View>
      <View style={styles.filterTileText}>
        <Text style={styles.filterTileLabel}>{label}</Text>
        <Text
          style={[styles.filterTileValue, active && styles.filterTileValueActive]}
          numberOfLines={1}
        >
          {value}
        </Text>
      </View>
      <Ionicons
        name="chevron-down"
        size={15}
        color={active ? colors.primary : colors.mutedText}
      />
    </Pressable>
  );
}

export function AgreementsListScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<AgreementFlowParamList, 'AgreementsList'>>();
  const lockedRole = route.params?.lockedRole;
  const { agreements, currentUserId } = useAppSelector(s => s);
  const [borrowerFilterId, setBorrowerFilterId] = useState<'All' | string>('All');
  const [statusFilter, setStatusFilter] = useState<AgreementStatus | 'All'>('All');
  const [picker, setPicker] = useState<null | 'borrower' | 'status'>(null);

  const partyOptions = useMemo(() => {
    const map = new Map<string, string>();
    agreements.forEach(a => {
      if (a.lender.id === currentUserId) {
        map.set(a.borrower.id, a.borrower.name);
      } else if (a.borrower.id === currentUserId) {
        map.set(a.lender.id, a.lender.name);
      }
    });
    return [...map.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((x, y) => x.name.localeCompare(y.name));
  }, [agreements, currentUserId]);

  const selectedBorrowerSub =
    borrowerFilterId === 'All'
      ? 'Everyone'
      : partyOptions.find(p => p.id === borrowerFilterId)?.name ?? 'Selected';

  const statusDisplay =
    statusFilter === 'All' ? 'All statuses' : statusFilter;

  const filtered = useMemo(() => {
    const list = agreements.filter(a => {
      const iAmLender = a.lender.id === currentUserId;
      const iAmBorrower = a.borrower.id === currentUserId;
      if (lockedRole === 'Borrower' && !iAmBorrower) return false;
      if (lockedRole === 'Lender' && !iAmLender) return false;
      if (lockedRole == null && !iAmLender && !iAmBorrower) return false;

      if (borrowerFilterId !== 'All') {
        const other = iAmLender ? a.borrower : a.lender;
        if (other.id !== borrowerFilterId) return false;
      }
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      return true;
    });
    return [...list].sort(
      (x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime(),
    );
  }, [agreements, currentUserId, borrowerFilterId, statusFilter, lockedRole]);

  const statuses: (AgreementStatus | 'All')[] = ['All', 'Active', 'Completed', 'Overdue', 'Disputed'];

  const borrowerFilterActive = borrowerFilterId !== 'All';
  const statusFilterActive = statusFilter !== 'All';

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView style={sharedStyles.screen} contentContainerStyle={sharedStyles.listContent}>
        <View style={styles.filterSection}>
          <View style={styles.filterSectionHeader}>
            <View>
              <Text style={styles.filterSectionTitle}>Filters</Text>
              <Text style={styles.filterSectionHint}>Narrow your agreement list</Text>
            </View>
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>{filtered.length}</Text>
              <Text style={styles.countPillLabel}>
                {filtered.length === 1 ? 'match' : 'matches'}
              </Text>
            </View>
          </View>
          <View style={styles.filterTilesRow}>
            <FilterTile
              icon="people-outline"
              label="Borrower"
              value={selectedBorrowerSub}
              active={borrowerFilterActive}
              onPress={() => setPicker('borrower')}
            />
            <FilterTile
              icon="pulse-outline"
              label="Status"
              value={statusDisplay}
              active={statusFilterActive}
              onPress={() => setPicker('status')}
            />
          </View>
        </View>

        <Modal visible={picker !== null} transparent animationType="fade">
          <View style={styles.modalBackdrop}>
            <Pressable style={StyleSheet.absoluteFill} onPress={() => setPicker(null)} />
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderIcon}>
                  <Ionicons
                    name={picker === 'borrower' ? 'people' : 'pulse'}
                    size={18}
                    color={colors.primary}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>
                    {picker === 'borrower' ? 'Borrower' : 'Status'}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    {picker === 'borrower'
                      ? 'Show agreements for one person or everyone'
                      : 'Filter by agreement state'}
                  </Text>
                </View>
              </View>
              <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
                {picker === 'borrower' && (
                  <>
                    <Pressable
                      style={[
                        styles.modalRow,
                        borrowerFilterId === 'All' && styles.modalRowSelected,
                      ]}
                      onPress={() => {
                        setBorrowerFilterId('All');
                        setPicker(null);
                      }}
                    >
                      <Text
                        style={[
                          styles.modalRowText,
                          borrowerFilterId === 'All' && styles.modalRowTextSelected,
                        ]}
                      >
                        Everyone
                      </Text>
                      {borrowerFilterId === 'All' ? (
                        <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                      ) : null}
                    </Pressable>
                    {partyOptions.map(p => {
                      const sel = borrowerFilterId === p.id;
                      return (
                        <Pressable
                          key={p.id}
                          style={[styles.modalRow, sel && styles.modalRowSelected]}
                          onPress={() => {
                            setBorrowerFilterId(p.id);
                            setPicker(null);
                          }}
                        >
                          <Text
                            style={[styles.modalRowText, sel && styles.modalRowTextSelected]}
                            numberOfLines={1}
                          >
                            {p.name}
                          </Text>
                          {sel ? (
                            <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </>
                )}
                {picker === 'status' &&
                  statuses.map(opt => {
                    const sel = statusFilter === opt;
                    const label =
                      opt === 'All' ? 'All statuses' : opt;
                    return (
                      <Pressable
                        key={String(opt)}
                        style={[styles.modalRow, sel && styles.modalRowSelected]}
                        onPress={() => {
                          setStatusFilter(opt);
                          setPicker(null);
                        }}
                      >
                        <Text
                          style={[styles.modalRowText, sel && styles.modalRowTextSelected]}
                        >
                          {label}
                        </Text>
                        {sel ? (
                          <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
                        ) : null}
                      </Pressable>
                    );
                  })}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {filtered.map(agreement => (
          <LoanAgreementCard
            key={agreement.id}
            agreement={agreement}
            variant={lockedRole === 'Borrower' ? 'borrower' : 'lender'}
            onViewDetails={() => navigation.navigate('AgreementDetail', { agreementId: agreement.id })}
            onTransact={() => {
              if (lockedRole === 'Borrower') {
                navigation.getParent()?.navigate('BorrowerPay');
              } else {
                navigation.navigate('AgreementDetail', { agreementId: agreement.id });
              }
            }}
          />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  filterSection: {
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    padding: 10,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: 'rgba(59,111,182,0.12)',
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  filterSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  filterSectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.2,
  },
  filterSectionHint: {
    fontSize: 10,
    color: colors.mutedText,
    marginTop: 2,
    fontWeight: '500',
  },
  countPill: {
    backgroundColor: colors.white,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 10,
    alignItems: 'center',
    minWidth: 56,
    borderWidth: 1,
    borderColor: 'rgba(59,111,182,0.15)',
  },
  countPillText: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.primary,
    fontVariant: ['tabular-nums'],
  },
  countPillLabel: {
    fontSize: 8,
    fontWeight: '600',
    color: colors.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 0,
  },
  filterTilesRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 8,
    paddingVertical: 8,
    gap: 6,
    minHeight: 56,
    shadowColor: colors.cardShadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 1,
  },
  filterTileActive: {
    borderColor: colors.primary,
    borderWidth: 1.5,
    backgroundColor: colors.purpleSoft,
    shadowColor: colors.primary,
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
  },
  filterTilePressed: {
    opacity: 0.92,
    transform: [{ scale: 0.99 }],
  },
  filterIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterIconCircleActive: {
    backgroundColor: colors.primary,
  },
  filterTileText: {
    flex: 1,
    minWidth: 0,
  },
  filterTileLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: colors.mutedText,
    textTransform: 'uppercase',
    letterSpacing: 0.45,
  },
  filterTileValue: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
    marginTop: 2,
  },
  filterTileValueActive: {
    color: colors.primary,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  modalCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    paddingTop: 12,
    paddingBottom: 6,
    maxHeight: '72%',
    shadowColor: colors.cardShadow,
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalHeaderIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: colors.text,
  },
  modalSubtitle: {
    fontSize: 11,
    color: colors.mutedText,
    marginTop: 2,
    lineHeight: 15,
  },
  modalScroll: {
    maxHeight: 280,
    paddingTop: 4,
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginHorizontal: 6,
    marginVertical: 1,
    borderRadius: 10,
    gap: 8,
  },
  modalRowSelected: {
    backgroundColor: colors.primarySoft,
  },
  modalRowText: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
    fontWeight: '500',
  },
  modalRowTextSelected: {
    fontWeight: '700',
    color: colors.primary,
  },
});
