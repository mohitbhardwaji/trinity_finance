import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { lenderStackScreenOptions } from '../../../components/navigation/AppChromeHeader';
import type { LenderAgreementsStackParamList } from '../types';
import { AgreementsListScreen } from '../../../screens/agreements/AgreementsListScreen';
import { AgreementDetailScreen } from '../../../screens/agreements/AgreementDetailScreen';
import { CreateAgreementScreen } from '../../../screens/agreements/CreateAgreementScreen';

const Stack = createNativeStackNavigator<LenderAgreementsStackParamList>();

export function LenderAgreementsStack() {
  return (
    <Stack.Navigator screenOptions={lenderStackScreenOptions()}>
      <Stack.Screen name="AgreementsList" component={AgreementsListScreen} options={{ headerTitle: 'Agreements' }} />
      <Stack.Screen name="AgreementDetail" component={AgreementDetailScreen} options={{ headerTitle: 'Agreement' }} />
      <Stack.Screen
        name="CreateAgreement"
        component={CreateAgreementScreen}
        initialParams={{ lenderOnly: true }}
        options={{ headerTitle: 'New agreement' }}
      />
    </Stack.Navigator>
  );
}
