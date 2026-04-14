import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { BorrowerHomeStackParamList } from '../types';
import { BorrowerHomeScreen } from '../../screens/BorrowerHomeScreen';

const Stack = createNativeStackNavigator<BorrowerHomeStackParamList>();

export function BorrowerHomeStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="BorrowerDashboard" component={BorrowerHomeScreen} />
    </Stack.Navigator>
  );
}
