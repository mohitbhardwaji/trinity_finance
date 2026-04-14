import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppSelector } from '../../../store/hooks';
import { sharedStyles } from '../../../styles/sharedStyles';
import { colors } from '../../../theme';
import { formatInr } from '../../../utils/currency';

export function BorrowerPayScreen() {
  const { agreements, currentUserId } = useAppSelector(s => s);
  const mine = useMemo(
    () => agreements.filter(a => a.borrower.id === currentUserId),
    [agreements, currentUserId],
  );
  const [agreementId, setAgreementId] = useState(mine[0]?.id ?? '');
  const [remark, setRemark] = useState('');
  const [markedPaid, setMarkedPaid] = useState(false);

  useEffect(() => {
    if (mine.length === 0) return;
    if (!mine.some(a => a.id === agreementId)) {
      setAgreementId(mine[0].id);
    }
  }, [mine, agreementId]);

  const selected = mine.find(a => a.id === agreementId) ?? mine[0];
  const next = selected?.payments.find(p => p.status === 'Pending');

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView style={sharedStyles.screen} contentContainerStyle={sharedStyles.listContent}>
        <Text style={sharedStyles.metaText}>Select a borrowing and confirm the next instalment.</Text>

        {mine.map(a => (
          <Pressable
            key={a.id}
            style={[
              sharedStyles.cardElevated,
              { borderColor: agreementId === a.id ? colors.primary : colors.border, borderWidth: agreementId === a.id ? 2 : 1 },
            ]}
            onPress={() => setAgreementId(a.id)}
          >
            <Text style={sharedStyles.metaStrong}>{a.title}</Text>
            <Text style={sharedStyles.metaText}>{formatInr(a.principal)} principal</Text>
          </Pressable>
        ))}

        {selected && next ? (
          <View style={sharedStyles.cardElevated}>
            <Text style={sharedStyles.sectionTitle}>Next payment</Text>
            <Text style={sharedStyles.metaStrong}>{formatInr(next.amount)}</Text>
            <Text style={sharedStyles.metaText}>Due {next.dueDate}</Text>
          </View>
        ) : (
          <Text style={sharedStyles.metaText}>No pending instalment for this agreement.</Text>
        )}

        <Text style={sharedStyles.sectionTitle}>Status</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable
            style={[sharedStyles.secondaryButton, markedPaid && { borderColor: colors.pistaDeep }]}
            onPress={() => setMarkedPaid(true)}
          >
            <Text style={sharedStyles.secondaryButtonText}>Mark paid</Text>
          </Pressable>
          <Pressable
            style={[sharedStyles.secondaryButton, !markedPaid && { opacity: 0.6 }]}
            onPress={() => setMarkedPaid(false)}
          >
            <Text style={sharedStyles.secondaryButtonText}>Not yet</Text>
          </Pressable>
        </View>

        <Text style={sharedStyles.metaText}>Remark</Text>
        <TextInput
          style={sharedStyles.input}
          placeholder="UPI ref, cash, partial…"
          placeholderTextColor={colors.mutedText}
          value={remark}
          onChangeText={setRemark}
          multiline
        />

        <Pressable style={sharedStyles.secondaryButton}>
          <Text style={sharedStyles.secondaryButtonText}>Attach proof image (stub)</Text>
        </Pressable>

        <Pressable style={sharedStyles.primaryButton}>
          <Text style={sharedStyles.primaryButtonText}>Submit to lender (stub)</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
