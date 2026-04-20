import React, { useMemo } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { lenderStackScreenOptions } from '../../../components/navigation/AppChromeHeader';
import { useTheme } from '../../../theme';
import type { LenderBorrowersStackParamList } from '../types';
import { BorrowersListScreen } from '../../screens/borrowers/BorrowersListScreen';
import { BorrowerDashboardScreen } from '../../screens/borrowers/BorrowerDashboardScreen';
import { CreateBorrowerScreen } from '../../screens/borrowers/CreateBorrowerScreen';

const Stack = createNativeStackNavigator<LenderBorrowersStackParamList>();

export function LenderBorrowersStack() {
  const { colors } = useTheme();
  const screenOptions = useMemo(() => lenderStackScreenOptions(colors), [colors]);
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen name="BorrowersList" component={BorrowersListScreen} options={{ headerTitle: 'Borrowers' }} />
      <Stack.Screen
        name="BorrowerDashboard"
        component={BorrowerDashboardScreen}
        options={({ route }) => ({ headerTitle: route.params.borrowerName })}
      />
      <Stack.Screen name="CreateBorrower" component={CreateBorrowerScreen} options={{ headerTitle: 'Create borrower' }} />
    </Stack.Navigator>
  );
}
