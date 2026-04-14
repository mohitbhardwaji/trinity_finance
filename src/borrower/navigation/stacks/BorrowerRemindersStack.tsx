import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { borrowerStackScreenOptions } from '../../../components/navigation/AppChromeHeader';
import type { BorrowerRemindersStackParamList } from '../types';
import { BorrowerRemindersScreen } from '../../screens/BorrowerRemindersScreen';

const Stack = createNativeStackNavigator<BorrowerRemindersStackParamList>();

export function BorrowerRemindersStack() {
  return (
    <Stack.Navigator screenOptions={borrowerStackScreenOptions()}>
      <Stack.Screen
        name="BorrowerRemindersHome"
        component={BorrowerRemindersScreen}
        options={{ headerTitle: 'Reminders' }}
      />
    </Stack.Navigator>
  );
}
