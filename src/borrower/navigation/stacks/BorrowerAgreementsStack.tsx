import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { borrowerStackScreenOptions } from '../../../components/navigation/AppChromeHeader';
import type { BorrowerAgreementsStackParamList } from '../types';
import { AgreementsListScreen } from '../../../screens/agreements/AgreementsListScreen';
import { AgreementDetailScreen } from '../../../screens/agreements/AgreementDetailScreen';

const Stack = createNativeStackNavigator<BorrowerAgreementsStackParamList>();

export function BorrowerAgreementsStack() {
  return (
    <Stack.Navigator screenOptions={borrowerStackScreenOptions()}>
      <Stack.Screen
        name="AgreementsList"
        component={AgreementsListScreen}
        initialParams={{ lockedRole: 'Borrower' }}
        options={{ headerTitle: 'My borrowings' }}
      />
      <Stack.Screen name="AgreementDetail" component={AgreementDetailScreen} options={{ headerTitle: 'Borrowing detail' }} />
    </Stack.Navigator>
  );
}
