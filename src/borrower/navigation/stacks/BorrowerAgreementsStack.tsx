import React, { useMemo } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { borrowerStackScreenOptions } from '../../../components/navigation/AppChromeHeader';
import { useTheme } from '../../../theme';
import type { BorrowerAgreementsStackParamList } from '../types';
import { AgreementsListScreen } from '../../../screens/agreements/AgreementsListScreen';
import { AgreementDetailScreen } from '../../../screens/agreements/AgreementDetailScreen';
import { LoanClosingScreen } from '../../../screens/agreements/LoanClosingScreen';

const Stack = createNativeStackNavigator<BorrowerAgreementsStackParamList>();

export function BorrowerAgreementsStack() {
  const { colors } = useTheme();
  const screenOptions = useMemo(() => borrowerStackScreenOptions(colors), [colors]);
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen
        name="AgreementsList"
        component={AgreementsListScreen}
        initialParams={{ lockedRole: 'Borrower' }}
        options={{ headerTitle: 'My borrowings' }}
      />
      <Stack.Screen name="AgreementDetail" component={AgreementDetailScreen} options={{ headerTitle: 'Borrowing detail' }} />
      <Stack.Screen name="LoanClosing" component={LoanClosingScreen} options={{ headerTitle: 'Close loan' }} />
    </Stack.Navigator>
  );
}
