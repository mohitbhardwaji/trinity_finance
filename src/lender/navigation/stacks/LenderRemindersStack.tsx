import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { lenderStackScreenOptions } from '../../../components/navigation/AppChromeHeader';
import type { LenderRemindersStackParamList } from '../types';
import { LenderRemindersScreen } from '../../screens/LenderRemindersScreen';

const Stack = createNativeStackNavigator<LenderRemindersStackParamList>();

export function LenderRemindersStack() {
  return (
    <Stack.Navigator screenOptions={lenderStackScreenOptions()}>
      <Stack.Screen name="LenderRemindersHome" component={LenderRemindersScreen} options={{ headerTitle: 'Reminders' }} />
    </Stack.Navigator>
  );
}
