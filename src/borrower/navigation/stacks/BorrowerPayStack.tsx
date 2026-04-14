import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { borrowerStackScreenOptions } from '../../../components/navigation/AppChromeHeader';
import type { BorrowerPayStackParamList } from '../types';
import { BorrowerPayScreen } from '../../screens/pay/BorrowerPayScreen';

const Stack = createNativeStackNavigator<BorrowerPayStackParamList>();

export function BorrowerPayStack() {
  return (
    <Stack.Navigator screenOptions={borrowerStackScreenOptions()}>
      <Stack.Screen name="PayHome" component={BorrowerPayScreen} options={{ headerTitle: 'Record payment' }} />
    </Stack.Navigator>
  );
}
