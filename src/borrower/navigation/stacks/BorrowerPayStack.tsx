import React, { useMemo } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { borrowerStackScreenOptions } from '../../../components/navigation/AppChromeHeader';
import { useTheme } from '../../../theme';
import type { BorrowerPayStackParamList } from '../types';
import { BorrowerPayScreen } from '../../screens/pay/BorrowerPayScreen';
import { BorrowerPayInstallmentScreen } from '../../screens/pay/BorrowerPayInstallmentScreen';
import { BorrowerPaySuccessScreen } from '../../screens/pay/BorrowerPaySuccessScreen';

const Stack = createNativeStackNavigator<BorrowerPayStackParamList>();

export function BorrowerPayStack() {
  const { colors } = useTheme();
  const screenOptions = useMemo(() => borrowerStackScreenOptions(colors), [colors]);
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen name="PayHome" component={BorrowerPayScreen} options={{ headerTitle: 'Record payment' }} />
      <Stack.Screen
        name="PayInstallment"
        component={BorrowerPayInstallmentScreen}
        options={{ headerTitle: 'Pay instalment' }}
      />
      <Stack.Screen
        name="PaySuccess"
        component={BorrowerPaySuccessScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}
