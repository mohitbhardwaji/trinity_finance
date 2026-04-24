import React, { useMemo } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { lenderStackScreenOptions } from '../../../components/navigation/AppChromeHeader';
import { useTheme } from '../../../theme';
import type { LenderAgreementsStackParamList } from '../types';
import { AgreementsListScreen } from '../../../screens/agreements/AgreementsListScreen';
import { AgreementDetailScreen } from '../../../screens/agreements/AgreementDetailScreen';
import { CreateAgreementScreen } from '../../../screens/agreements/CreateAgreementScreen';
import { SelectAgreementTypeScreen } from '../../../screens/agreements/SelectAgreementTypeScreen';
import { LoanClosingScreen } from '../../../screens/agreements/LoanClosingScreen';
import { CreateAgreementSuccessScreen } from '../../../screens/agreements/CreateAgreementSuccessScreen';

const Stack = createNativeStackNavigator<LenderAgreementsStackParamList>();

export function LenderAgreementsStack() {
  const { colors } = useTheme();
  const screenOptions = useMemo(() => lenderStackScreenOptions(colors), [colors]);
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen name="AgreementsList" component={AgreementsListScreen} options={{ headerTitle: 'Agreements' }} />
      <Stack.Screen name="AgreementDetail" component={AgreementDetailScreen} options={{ headerTitle: 'Agreement' }} />
      <Stack.Screen name="LoanClosing" component={LoanClosingScreen} options={{ headerTitle: 'Close loan' }} />
      <Stack.Screen
        name="SelectAgreementType"
        component={SelectAgreementTypeScreen}
        options={{ headerTitle: 'New agreement' }}
      />
      <Stack.Screen
        name="CreateAgreement"
        component={CreateAgreementScreen}
        options={{ headerTitle: 'Loan details' }}
      />
      <Stack.Screen
        name="CreateAgreementSuccess"
        component={CreateAgreementSuccessScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}
