import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { lenderStackScreenOptions } from '../../../components/navigation/AppChromeHeader';
import type { LenderBorrowersStackParamList } from '../types';
import { BorrowersListScreen } from '../../screens/borrowers/BorrowersListScreen';
import { BorrowerDashboardScreen } from '../../screens/borrowers/BorrowerDashboardScreen';

const Stack = createNativeStackNavigator<LenderBorrowersStackParamList>();

export function LenderBorrowersStack() {
  return (
    <Stack.Navigator screenOptions={lenderStackScreenOptions()}>
      <Stack.Screen name="BorrowersList" component={BorrowersListScreen} options={{ headerTitle: 'Borrowers' }} />
      <Stack.Screen
        name="BorrowerDashboard"
        component={BorrowerDashboardScreen}
        options={({ route }) => ({ headerTitle: route.params.borrowerName })}
      />
    </Stack.Navigator>
  );
}
