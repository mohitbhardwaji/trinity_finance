import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { BorrowerProfileStackParamList } from '../types';
import { SettingsScreen } from '../../../screens/settings/SettingsScreen';

const Stack = createNativeStackNavigator<BorrowerProfileStackParamList>();

function BorrowerSettingsTab() {
  return <SettingsScreen borrowerTabLayout />;
}

export function BorrowerProfileStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="BorrowerProfileHome" component={BorrowerSettingsTab} />
    </Stack.Navigator>
  );
}
