import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useAppDispatch } from '../../store/hooks';
import { createAgreement } from '../../store/agreementsSlice';
import { Agreement } from '../../types';
import { FilterChip } from '../../components/FilterChip';
import { FormInput } from '../../components/FormInput';
import { sharedStyles } from '../../styles/sharedStyles';
import type { AgreementFlowParamList } from '../../navigation/AgreementFlowParamList';

export function CreateAgreementScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<AgreementFlowParamList, 'CreateAgreement'>>();
  const lenderOnly = route.params?.lenderOnly === true;
  const dispatch = useAppDispatch();
  const [formState, setFormState] = useState({
    title: '',
    partnerName: '',
    partnerPhone: '',
    role: 'Lender' as 'Lender' | 'Borrower',
    model: 'Interest First + Installment Principal' as Agreement['model'],
    principal: '100000',
    interestOrProfitPercent: '10',
    penaltyPercent: '2',
    timelineMonths: '12',
    collateral: '',
  });

  useEffect(() => {
    if (lenderOnly) {
      setFormState(s => ({ ...s, role: 'Lender' }));
    }
  }, [lenderOnly]);

  const onSubmit = () => {
    if (!formState.title || !formState.partnerName) return;
    dispatch(
      createAgreement({
        title: formState.title,
        role: formState.role,
        partnerName: formState.partnerName,
        partnerPhone: formState.partnerPhone || '+91 0000000000',
        model: formState.model,
        principal: Number(formState.principal),
        interestOrProfitPercent: Number(formState.interestOrProfitPercent),
        penaltyPercent: Number(formState.penaltyPercent),
        timelineMonths: Number(formState.timelineMonths),
        collateral: formState.collateral,
      }),
    );
    navigation.navigate('AgreementsList');
  };

  return (
    <SafeAreaView style={sharedStyles.screen} edges={['bottom', 'left', 'right']}>
      <ScrollView style={sharedStyles.screen} contentContainerStyle={sharedStyles.listContent}>
        <FormInput
          label="Agreement title"
          value={formState.title}
          onChangeText={v => setFormState(s => ({ ...s, title: v }))}
        />
        <FormInput
          label="Borrower name"
          value={formState.partnerName}
          onChangeText={v => setFormState(s => ({ ...s, partnerName: v }))}
        />
        <FormInput
          label="Borrower phone"
          value={formState.partnerPhone}
          onChangeText={v => setFormState(s => ({ ...s, partnerPhone: v }))}
        />
        {!lenderOnly ? (
          <View style={sharedStyles.row}>
            <FilterChip
              text="You are Lender"
              active={formState.role === 'Lender'}
              onPress={() => setFormState(s => ({ ...s, role: 'Lender' }))}
            />
            <FilterChip
              text="You are Borrower"
              active={formState.role === 'Borrower'}
              onPress={() => setFormState(s => ({ ...s, role: 'Borrower' }))}
            />
          </View>
        ) : (
          <Text style={sharedStyles.metaText}>You are creating this agreement as the lender.</Text>
        )}
        <FormInput
          label="Model"
          value={formState.model}
          onChangeText={v => setFormState(s => ({ ...s, model: v as Agreement['model'] }))}
        />
        <FormInput
          label="Principal amount"
          keyboardType="numeric"
          value={formState.principal}
          onChangeText={v => setFormState(s => ({ ...s, principal: v }))}
        />
        <FormInput
          label="Interest or profit %"
          keyboardType="numeric"
          value={formState.interestOrProfitPercent}
          onChangeText={v => setFormState(s => ({ ...s, interestOrProfitPercent: v }))}
        />
        <FormInput
          label="Penalty %"
          keyboardType="numeric"
          value={formState.penaltyPercent}
          onChangeText={v => setFormState(s => ({ ...s, penaltyPercent: v }))}
        />
        <FormInput
          label="Timeline (months)"
          keyboardType="numeric"
          value={formState.timelineMonths}
          onChangeText={v => setFormState(s => ({ ...s, timelineMonths: v }))}
        />
        <FormInput
          label="Collateral (optional)"
          value={formState.collateral}
          onChangeText={v => setFormState(s => ({ ...s, collateral: v }))}
        />
        <Text style={sharedStyles.metaText}>
          Optional: agreement PDF, WhatsApp invite link, and payment proof uploads will plug in here.
        </Text>
        <Pressable style={sharedStyles.primaryButton} onPress={onSubmit}>
          <Text style={sharedStyles.primaryButtonText}>Save agreement</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
